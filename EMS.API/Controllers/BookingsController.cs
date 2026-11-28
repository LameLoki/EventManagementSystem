using System.Security.Claims;
using EMS.API.Data;
using EMS.API.DTOs.Bookings;
using EMS.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BookingsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public BookingsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [Authorize(Roles = "Participant")]
    [HttpPost]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BookingDto>> CreateBooking([FromBody] CreateBookingDto dto)
    {
        var userId = GetCurrentUserId();
        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized();
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var ev = await _context.Events.FirstOrDefaultAsync(e => e.Id == dto.EventId);
        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {dto.EventId} was not found." });
        }

        if (ev.Status != EventStatus.Published)
        {
            return BadRequest(new { message = "Only published events can be booked." });
        }

        if (ev.AvailableSeats <= 0)
        {
            return BadRequest(new { message = "No available seats remaining for this event." });
        }

        var hasExistingBooking = await _context.Bookings.AnyAsync(b =>
            b.EventId == dto.EventId &&
            b.UserId == userId &&
            b.Status == BookingStatus.Confirmed);

        if (hasExistingBooking)
        {
            return Conflict(new { message = "You already have a confirmed booking for this event." });
        }

        ev.AvailableSeats -= 1;

        var booking = new Booking
        {
            EventId = ev.Id,
            UserId = userId,
            BookingDate = DateTime.UtcNow,
            Status = BookingStatus.Confirmed
        };

        _context.Bookings.Add(booking);
        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        await _context.Entry(booking).Reference(b => b.Event).LoadAsync();
        await _context.Entry(booking).Reference(b => b.User).LoadAsync();

        return CreatedAtAction(nameof(GetMyBookings), new { id = booking.Id }, MapToDto(booking));
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CancelBooking(int id)
    {
        var userId = GetCurrentUserId();
        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized();
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var booking = await _context.Bookings
            .Include(b => b.Event)
            .FirstOrDefaultAsync(b => b.Id == id);

        if (booking is null)
        {
            return NotFound(new { message = $"Booking with ID {id} was not found." });
        }

        if (booking.UserId != userId)
        {
            return Forbid();
        }

        if (booking.Status == BookingStatus.Cancelled)
        {
            return BadRequest(new { message = "Booking is already cancelled." });
        }

        booking.Status = BookingStatus.Cancelled;
        if (booking.Event.AvailableSeats < booking.Event.Capacity)
        {
            booking.Event.AvailableSeats += 1;
        }

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return NoContent();
    }

    [Authorize]
    [HttpGet("my")]
    [ProducesResponseType(typeof(IEnumerable<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<BookingDto>>> GetMyBookings()
    {
        var userId = GetCurrentUserId();
        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized();
        }

        var bookings = await _context.Bookings
            .AsNoTracking()
            .Include(b => b.Event)
            .Include(b => b.User)
            .Where(b => b.UserId == userId)
            .OrderByDescending(b => b.BookingDate)
            .Select(b => new BookingDto
            {
                Id = b.Id,
                EventId = b.EventId,
                EventTitle = b.Event.Title,
                EventDate = b.Event.EventDate,
                Location = b.Event.Location,
                UserId = b.UserId,
                UserFullName = b.User.FullName,
                UserEmail = b.User.Email ?? string.Empty,
                BookingDate = b.BookingDate,
                Status = b.Status
            })
            .ToListAsync();

        return Ok(bookings);
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpGet("event/{eventId:int}")]
    [ProducesResponseType(typeof(IEnumerable<BookingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IEnumerable<BookingDto>>> GetEventBookings(int eventId)
    {
        var ev = await _context.Events
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == eventId);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {eventId} was not found." });
        }

        var userId = GetCurrentUserId();
        if (!User.IsInRole("SuperAdmin") && ev.OrganiserId != userId)
        {
            return Forbid();
        }

        var bookings = await _context.Bookings
            .AsNoTracking()
            .Include(b => b.Event)
            .Include(b => b.User)
            .Where(b => b.EventId == eventId)
            .OrderByDescending(b => b.BookingDate)
            .Select(b => new BookingDto
            {
                Id = b.Id,
                EventId = b.EventId,
                EventTitle = b.Event.Title,
                EventDate = b.Event.EventDate,
                Location = b.Event.Location,
                UserId = b.UserId,
                UserFullName = b.User.FullName,
                UserEmail = b.User.Email ?? string.Empty,
                BookingDate = b.BookingDate,
                Status = b.Status
            })
            .ToListAsync();

        return Ok(bookings);
    }

    private string? GetCurrentUserId()
    {
        return User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("userId");
    }

    private static BookingDto MapToDto(Booking booking)
    {
        return new BookingDto
        {
            Id = booking.Id,
            EventId = booking.EventId,
            EventTitle = booking.Event?.Title ?? string.Empty,
            EventDate = booking.Event?.EventDate ?? DateTime.MinValue,
            Location = booking.Event?.Location ?? string.Empty,
            UserId = booking.UserId,
            UserFullName = booking.User?.FullName ?? string.Empty,
            UserEmail = booking.User?.Email ?? string.Empty,
            BookingDate = booking.BookingDate,
            Status = booking.Status
        };
    }
}
