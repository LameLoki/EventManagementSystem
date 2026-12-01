using System.Security.Claims;
using EMS.API.Data;
using EMS.API.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace EMS.Tests;

internal sealed class TestDbFixture : IDisposable
{
    private readonly SqliteConnection _connection;

    public ApplicationDbContext Context { get; }

    public TestDbFixture()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;

        Context = new ApplicationDbContext(options);
        Context.Database.EnsureCreated();
    }

    public async Task<ApplicationUser> SeedUserAsync(string id, string email, string fullName)
    {
        var user = new ApplicationUser
        {
            Id = id,
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            FullName = fullName,
            CreatedAt = DateTime.UtcNow
        };

        Context.Users.Add(user);
        await Context.SaveChangesAsync();
        return user;
    }

    public async Task<Event> SeedEventAsync(
        string organiserId,
        string title = "Tech Summit",
        int capacity = 10,
        int? availableSeats = null,
        EventStatus status = EventStatus.Published,
        DateTime? eventDate = null)
    {
        var ev = new Event
        {
            Title = title,
            Description = "Annual technical conference and workshops.",
            EventDate = eventDate ?? DateTime.UtcNow.AddDays(14),
            Location = "Bengaluru",
            Capacity = capacity,
            AvailableSeats = availableSeats ?? capacity,
            Status = status,
            OrganiserId = organiserId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        Context.Events.Add(ev);
        await Context.SaveChangesAsync();
        return ev;
    }

    public static ControllerContext CreateUserContext(string userId, string role)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId),
            new Claim(ClaimTypes.Role, role)
        };

        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        return new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
    }

    public void Dispose()
    {
        Context.Dispose();
        _connection.Dispose();
    }
}
