using EMS.API.Controllers;
using EMS.API.DTOs.Events;
using EMS.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.Tests;

public class EventsControllerTests
{
    [Fact]
    public async Task CreateEvent_ValidInput_StartsAsDraftWithFullSeats()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var dto = new CreateEventDto
        {
            Title = "DotNet Conf",
            Description = "Deep dive into ASP.NET Core 8 and EF Core.",
            EventDate = DateTime.UtcNow.AddDays(10),
            Location = "Hyderabad",
            Capacity = 50
        };

        var result = await controller.CreateEvent(dto);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var eventDto = Assert.IsType<EventDto>(created.Value);
        Assert.Equal(EventStatus.Draft, eventDto.Status);
        Assert.Equal(50, eventDto.Capacity);
        Assert.Equal(50, eventDto.AvailableSeats);
        Assert.Equal("org-1", eventDto.OrganiserId);
    }

    [Fact]
    public async Task PublishEvent_DraftByOwner_TransitionsToPublished()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        var ev = await fixture.SeedEventAsync("org-1", status: EventStatus.Draft);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var result = await controller.PublishEvent(ev.Id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<EventDto>(ok.Value);
        Assert.Equal(EventStatus.Published, dto.Status);
    }

    [Theory]
    [InlineData(EventStatus.Cancelled)]
    [InlineData(EventStatus.Completed)]
    public async Task PublishEvent_CancelledOrCompleted_ReturnsBadRequest(EventStatus initialStatus)
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        var ev = await fixture.SeedEventAsync("org-1", status: initialStatus);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var result = await controller.PublishEvent(ev.Id);

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public async Task PublishEvent_DifferentOrganiser_ReturnsForbid()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org1@ems.com", "Organiser One");
        await fixture.SeedUserAsync("org-2", "org2@ems.com", "Organiser Two");
        var ev = await fixture.SeedEventAsync("org-1", status: EventStatus.Draft);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-2", "EventOrganiser")
        };

        var result = await controller.PublishEvent(ev.Id);

        Assert.IsType<ForbidResult>(result.Result);
    }

    [Fact]
    public async Task PublishEvent_SuperAdmin_CanPublishAnyOrganisersEvent()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org1@ems.com", "Organiser One");
        await fixture.SeedUserAsync("admin-1", "admin@ems.com", "System Admin");
        var ev = await fixture.SeedEventAsync("org-1", status: EventStatus.Draft);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("admin-1", "SuperAdmin")
        };

        var result = await controller.PublishEvent(ev.Id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<EventDto>(ok.Value);
        Assert.Equal(EventStatus.Published, dto.Status);
    }

    [Fact]
    public async Task CancelEvent_WithConfirmedBookings_CancelsAllBookingsAndRestoresSeats()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        await fixture.SeedUserAsync("part-2", "p2@ems.com", "Participant Two");

        var ev = await fixture.SeedEventAsync("org-1", capacity: 5, availableSeats: 3, status: EventStatus.Published);
        fixture.Context.Bookings.AddRange(
            new Booking { EventId = ev.Id, UserId = "part-1", Status = BookingStatus.Confirmed },
            new Booking { EventId = ev.Id, UserId = "part-2", Status = BookingStatus.Confirmed }
        );
        await fixture.Context.SaveChangesAsync();

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var result = await controller.CancelEvent(ev.Id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<EventDto>(ok.Value);
        Assert.Equal(EventStatus.Cancelled, dto.Status);
        Assert.Equal(5, dto.AvailableSeats);

        var bookings = await fixture.Context.Bookings.AsNoTracking().Where(b => b.EventId == ev.Id).ToListAsync();
        Assert.All(bookings, b => Assert.Equal(BookingStatus.Cancelled, b.Status));
    }

    [Fact]
    public async Task CancelEvent_CompletedEvent_ReturnsBadRequest()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        var ev = await fixture.SeedEventAsync("org-1", status: EventStatus.Completed);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var result = await controller.CancelEvent(ev.Id);

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public async Task UpdateEvent_CapacityLowerThanBookedSeats_ReturnsBadRequest()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 10, availableSeats: 6, status: EventStatus.Published);

        var controller = new EventsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("org-1", "EventOrganiser")
        };

        var updateDto = new UpdateEventDto
        {
            Title = "Updated Summit",
            Description = "Updated description with enough detail.",
            EventDate = DateTime.UtcNow.AddDays(15),
            Location = "Pune",
            Capacity = 3
        };

        var result = await controller.UpdateEvent(ev.Id, updateDto);

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }
}
