using System.Security.Claims;
using EMS.API.Data;
using EMS.API.DTOs.Events;
using EMS.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class EventsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public EventsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [AllowAnonymous]
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<EventDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<EventDto>>> GetEvents([FromQuery] string? search = null)
    {
        var isAdminOrOrganiser = User.Identity?.IsAuthenticated == true &&
            (User.IsInRole("SuperAdmin") || User.IsInRole("EventOrganiser"));

        var query = _context.Events
            .AsNoTracking()
            .Include(e => e.Organiser)
            .AsQueryable();

        if (!isAdminOrOrganiser)
        {
            query = query.Where(e => e.Status == EventStatus.Published);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(e =>
                e.Title.ToLower().Contains(term) ||
                e.Description.ToLower().Contains(term) ||
                e.Location.ToLower().Contains(term));
        }

        var events = await query
            .OrderBy(e => e.EventDate)
            .Select(e => new EventDto
            {
                Id = e.Id,
                Title = e.Title,
                Description = e.Description,
                EventDate = e.EventDate,
                Location = e.Location,
                Capacity = e.Capacity,
                AvailableSeats = e.AvailableSeats,
                Status = e.Status,
                OrganiserId = e.OrganiserId,
                OrganiserName = e.Organiser != null ? e.Organiser.FullName : string.Empty,
                CreatedAt = e.CreatedAt,
                UpdatedAt = e.UpdatedAt
            })
            .ToListAsync();

        return Ok(events);
    }

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventDto>> GetEvent(int id)
    {
        var ev = await _context.Events
            .AsNoTracking()
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        var isAdminOrOrganiser = User.Identity?.IsAuthenticated == true &&
            (User.IsInRole("SuperAdmin") || User.IsInRole("EventOrganiser"));

        if (ev.Status != EventStatus.Published && !isAdminOrOrganiser)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        return Ok(MapToDto(ev));
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpPost]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<EventDto>> CreateEvent([FromBody] CreateEventDto dto)
    {
        var userId = GetCurrentUserId();
        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized();
        }

        var eventDate = dto.ResolvedEventDate;
        if (eventDate <= DateTime.UtcNow)
        {
            return BadRequest(new { message = "Event date must be in the future." });
        }

        var ev = new Event
        {
            Title = dto.Title.Trim(),
            Description = dto.Description.Trim(),
            EventDate = eventDate,
            Location = dto.Location.Trim(),
            Capacity = dto.Capacity,
            AvailableSeats = dto.Capacity,
            Status = EventStatus.Draft,
            OrganiserId = userId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Events.Add(ev);
        await _context.SaveChangesAsync();

        await _context.Entry(ev).Reference(e => e.Organiser).LoadAsync();

        return CreatedAtAction(nameof(GetEvent), new { id = ev.Id }, MapToDto(ev));
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventDto>> UpdateEvent(int id, [FromBody] UpdateEventDto dto)
    {
        var ev = await _context.Events
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        if (!CanManageEvent(ev))
        {
            return Forbid();
        }

        var bookedSeats = ev.Capacity - ev.AvailableSeats;
        if (dto.Capacity < bookedSeats)
        {
            return BadRequest(new
            {
                message = $"Capacity cannot be reduced below the number of already booked seats ({bookedSeats})."
            });
        }

        ev.Title = dto.Title.Trim();
        ev.Description = dto.Description.Trim();
        ev.EventDate = dto.ResolvedEventDate;
        ev.Location = dto.Location.Trim();
        ev.Capacity = dto.Capacity;
        ev.AvailableSeats = dto.Capacity - bookedSeats;
        ev.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(MapToDto(ev));
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteEvent(int id)
    {
        var ev = await _context.Events.FindAsync(id);
        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        if (!CanManageEvent(ev))
        {
            return Forbid();
        }

        _context.Events.Remove(ev);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpPut("{id:int}/publish")]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventDto>> PublishEvent(int id)
    {
        var ev = await _context.Events
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        if (!CanManageEvent(ev))
        {
            return Forbid();
        }

        if (ev.Status == EventStatus.Cancelled || ev.Status == EventStatus.Completed)
        {
            return BadRequest(new { message = $"Cannot publish an event with status {ev.Status}." });
        }

        ev.Status = EventStatus.Published;
        ev.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(MapToDto(ev));
    }

    [Authorize(Roles = "EventOrganiser,SuperAdmin")]
    [HttpPut("{id:int}/cancel")]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventDto>> CancelEvent(int id)
    {
        var ev = await _context.Events
            .Include(e => e.Organiser)
            .Include(e => e.Bookings)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        if (!CanManageEvent(ev))
        {
            return Forbid();
        }

        if (ev.Status == EventStatus.Completed)
        {
            return BadRequest(new { message = "Cannot cancel a completed event." });
        }

        ev.Status = EventStatus.Cancelled;
        ev.AvailableSeats = ev.Capacity;
        ev.UpdatedAt = DateTime.UtcNow;

        foreach (var booking in ev.Bookings.Where(b => b.Status == BookingStatus.Confirmed))
        {
            booking.Status = BookingStatus.Cancelled;
        }

        await _context.SaveChangesAsync();

        return Ok(MapToDto(ev));
    }

    private string? GetCurrentUserId()
    {
        return User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("userId");
    }

    private bool CanManageEvent(Event ev)
    {
        if (User.IsInRole("SuperAdmin"))
        {
            return true;
        }

        var userId = GetCurrentUserId();
        return !string.IsNullOrEmpty(userId) && ev.OrganiserId == userId;
    }

    private static EventDto MapToDto(Event ev)
    {
        return new EventDto
        {
            Id = ev.Id,
            Title = ev.Title,
            Description = ev.Description,
            EventDate = ev.EventDate,
            Location = ev.Location,
            Capacity = ev.Capacity,
            AvailableSeats = ev.AvailableSeats,
            Status = ev.Status,
            OrganiserId = ev.OrganiserId,
            OrganiserName = ev.Organiser?.FullName ?? string.Empty,
            CreatedAt = ev.CreatedAt,
            UpdatedAt = ev.UpdatedAt
        };
    }
}
