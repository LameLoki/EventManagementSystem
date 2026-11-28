using System.Security.Claims;
using EMS.API.Data;
using EMS.API.DTOs.Auth;
using EMS.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SuperAdmin")]
public class UsersController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ApplicationDbContext _context;

    public UsersController(UserManager<ApplicationUser> userManager, ApplicationDbContext context)
    {
        _userManager = userManager;
        _context = context;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<UserDto>>> GetUsers()
    {
        var users = await _context.Users
            .AsNoTracking()
            .OrderByDescending(u => u.CreatedAt)
            .ToListAsync();

        var userDtos = new List<UserDto>(users.Count);
        foreach (var user in users)
        {
            var roles = await _userManager.GetRolesAsync(user);
            userDtos.Add(new UserDto
            {
                Id = user.Id,
                Email = user.Email ?? string.Empty,
                FullName = user.FullName,
                Role = roles.FirstOrDefault() ?? "Participant",
                CreatedAt = user.CreatedAt
            });
        }

        return Ok(userDtos);
    }

    [HttpPut("change-role")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> ChangeRole([FromBody] ChangeRoleDto dto)
    {
        var newRole = dto.ResolvedRole;
        if (!DbSeeder.Roles.Contains(newRole))
        {
            return BadRequest(new
            {
                message = $"Invalid role '{newRole}'. Valid roles are: {string.Join(", ", DbSeeder.Roles)}."
            });
        }

        var user = await _userManager.FindByIdAsync(dto.UserId);
        if (user is null)
        {
            return NotFound(new { message = $"User with ID '{dto.UserId}' was not found." });
        }

        var currentRoles = await _userManager.GetRolesAsync(user);
        if (currentRoles.Count > 0)
        {
            var removeResult = await _userManager.RemoveFromRolesAsync(user, currentRoles);
            if (!removeResult.Succeeded)
            {
                return BadRequest(new
                {
                    message = "Failed to remove existing roles.",
                    errors = removeResult.Errors.Select(e => e.Description)
                });
            }
        }

        var addResult = await _userManager.AddToRoleAsync(user, newRole);
        if (!addResult.Succeeded)
        {
            return BadRequest(new
            {
                message = "Failed to assign new role.",
                errors = addResult.Errors.Select(e => e.Description)
            });
        }

        return Ok(new UserDto
        {
            Id = user.Id,
            Email = user.Email ?? string.Empty,
            FullName = user.FullName,
            Role = newRole,
            CreatedAt = user.CreatedAt
        });
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteUser(string id)
    {
        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("userId");
        if (id == currentUserId)
        {
            return BadRequest(new { message = "You cannot delete your own account." });
        }

        var user = await _userManager.FindByIdAsync(id);
        if (user is null)
        {
            return NotFound(new { message = $"User with ID '{id}' was not found." });
        }

        var hasOrganisedEvents = await _context.Events.AnyAsync(e => e.OrganiserId == id);
        if (hasOrganisedEvents)
        {
            return BadRequest(new
            {
                message = "Cannot delete user because they are the organiser of existing events. Delete or reassign those events first."
            });
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var userBookings = await _context.Bookings
            .Include(b => b.Event)
            .Where(b => b.UserId == id)
            .ToListAsync();

        foreach (var booking in userBookings)
        {
            if (booking.Status == BookingStatus.Confirmed &&
                booking.Event.AvailableSeats < booking.Event.Capacity)
            {
                booking.Event.AvailableSeats += 1;
            }
        }

        if (userBookings.Count > 0)
        {
            _context.Bookings.RemoveRange(userBookings);
            await _context.SaveChangesAsync();
        }

        var result = await _userManager.DeleteAsync(user);
        if (!result.Succeeded)
        {
            await transaction.RollbackAsync();
            return BadRequest(new
            {
                message = "Failed to delete user.",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        await transaction.CommitAsync();
        return NoContent();
    }
}
