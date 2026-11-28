using EMS.API.Data;
using EMS.API.DTOs.Reports;
using EMS.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SuperAdmin,EventOrganiser")]
public class ReportsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ReportsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(DashboardDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardDto>> GetDashboard()
    {
        var now = DateTime.UtcNow;

        var totalEvents = await _context.Events.CountAsync();
        var totalBookings = await _context.Bookings.CountAsync(b => b.Status == BookingStatus.Confirmed);
        var totalUsers = await _context.Users.CountAsync();
        var upcomingEventsCount = await _context.Events.CountAsync(e =>
            e.Status == EventStatus.Published && e.EventDate >= now);

        return Ok(new DashboardDto
        {
            TotalEvents = totalEvents,
            TotalBookings = totalBookings,
            TotalUsers = totalUsers,
            UpcomingEventsCount = upcomingEventsCount
        });
    }

    [HttpGet("event/{id:int}")]
    [ProducesResponseType(typeof(EventReportDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventReportDto>> GetEventReport(int id)
    {
        var ev = await _context.Events
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev is null)
        {
            return NotFound(new { message = $"Event with ID {id} was not found." });
        }

        var totalBookings = await _context.Bookings
            .CountAsync(b => b.EventId == id && b.Status == BookingStatus.Confirmed);

        var utilizationPercentage = ev.Capacity > 0
            ? Math.Round((double)totalBookings / ev.Capacity * 100, 2)
            : 0;

        return Ok(new EventReportDto
        {
            EventTitle = ev.Title,
            TotalBookings = totalBookings,
            Capacity = ev.Capacity,
            AvailableSeats = ev.AvailableSeats,
            UtilizationPercentage = utilizationPercentage
        });
    }

    [HttpGet("popular-events")]
    [ProducesResponseType(typeof(IEnumerable<PopularEventDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<PopularEventDto>>> GetPopularEvents()
    {
        var popularEvents = await _context.Events
            .AsNoTracking()
            .Select(e => new PopularEventDto
            {
                EventId = e.Id,
                Title = e.Title,
                BookingsCount = e.Bookings.Count(b => b.Status == BookingStatus.Confirmed),
                Capacity = e.Capacity
            })
            .OrderByDescending(p => p.BookingsCount)
            .ThenBy(p => p.Title)
            .Take(5)
            .ToListAsync();

        return Ok(popularEvents);
    }
}
