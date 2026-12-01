using EMS.API.Controllers;
using EMS.API.DTOs.Bookings;
using EMS.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EMS.Tests;

public class BookingsControllerTests
{
    [Fact]
    public async Task CreateBooking_ValidPublishedEvent_DecrementsAvailableSeats()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 3, status: EventStatus.Published);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var result = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });

        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);
        var dto = Assert.IsType<BookingDto>(createdResult.Value);
        Assert.Equal(ev.Id, dto.EventId);
        Assert.Equal(BookingStatus.Confirmed, dto.Status);

        var updatedEvent = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(2, updatedEvent.AvailableSeats);
    }

    [Fact]
    public async Task CreateBooking_WhenCapacityFull_ReturnsBadRequest()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 1, availableSeats: 0, status: EventStatus.Published);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var result = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });

        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal(0, await fixture.Context.Bookings.CountAsync());
    }

    [Theory]
    [InlineData(EventStatus.Draft)]
    [InlineData(EventStatus.Cancelled)]
    [InlineData(EventStatus.Completed)]
    public async Task CreateBooking_UnpublishedEvent_ReturnsBadRequest(EventStatus status)
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 5, status: status);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var result = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });

        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal(0, await fixture.Context.Bookings.CountAsync());
    }

    [Fact]
    public async Task CreateBooking_DuplicateConfirmedBooking_ReturnsConflictAndPreservesSeats()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 5, status: EventStatus.Published);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var firstResult = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        Assert.IsType<CreatedAtActionResult>(firstResult.Result);

        var duplicateResult = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        Assert.IsType<ConflictObjectResult>(duplicateResult.Result);

        var updatedEvent = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(4, updatedEvent.AvailableSeats);
        Assert.Equal(1, await fixture.Context.Bookings.CountAsync(b => b.Status == BookingStatus.Confirmed));
    }

    [Fact]
    public async Task CreateBooking_MultipleParticipantsWithinCapacity_EnforcesSeatLimit()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        await fixture.SeedUserAsync("part-2", "p2@ems.com", "Participant Two");
        await fixture.SeedUserAsync("part-3", "p3@ems.com", "Participant Three");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 2, status: EventStatus.Published);

        var c1 = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };
        var c2 = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-2", "Participant")
        };
        var c3 = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-3", "Participant")
        };

        Assert.IsType<CreatedAtActionResult>((await c1.CreateBooking(new CreateBookingDto { EventId = ev.Id })).Result);
        Assert.IsType<CreatedAtActionResult>((await c2.CreateBooking(new CreateBookingDto { EventId = ev.Id })).Result);
        Assert.IsType<BadRequestObjectResult>((await c3.CreateBooking(new CreateBookingDto { EventId = ev.Id })).Result);

        var updatedEvent = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(0, updatedEvent.AvailableSeats);
    }

    [Fact]
    public async Task CancelBooking_OwnConfirmedBooking_RestoresSeatAndAllowsRebooking()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 2, status: EventStatus.Published);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var createResult = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        var bookingDto = Assert.IsType<BookingDto>(Assert.IsType<CreatedAtActionResult>(createResult.Result).Value);

        var cancelResult = await controller.CancelBooking(bookingDto.Id);
        Assert.IsType<NoContentResult>(cancelResult);

        var eventAfterCancel = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(2, eventAfterCancel.AvailableSeats);

        var cancelledBooking = await fixture.Context.Bookings.AsNoTracking().FirstAsync(b => b.Id == bookingDto.Id);
        Assert.Equal(BookingStatus.Cancelled, cancelledBooking.Status);

        var rebookResult = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        Assert.IsType<CreatedAtActionResult>(rebookResult.Result);

        var eventAfterRebook = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(1, eventAfterRebook.AvailableSeats);
    }

    [Fact]
    public async Task CancelBooking_AlreadyCancelled_ReturnsBadRequest()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 2, status: EventStatus.Published);

        var controller = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };

        var createResult = await controller.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        var bookingDto = Assert.IsType<BookingDto>(Assert.IsType<CreatedAtActionResult>(createResult.Result).Value);

        Assert.IsType<NoContentResult>(await controller.CancelBooking(bookingDto.Id));
        Assert.IsType<BadRequestObjectResult>(await controller.CancelBooking(bookingDto.Id));

        var updatedEvent = await fixture.Context.Events.AsNoTracking().FirstAsync(e => e.Id == ev.Id);
        Assert.Equal(2, updatedEvent.AvailableSeats);
    }

    [Fact]
    public async Task CancelBooking_DifferentUser_ReturnsForbid()
    {
        using var fixture = new TestDbFixture();
        await fixture.SeedUserAsync("org-1", "org@ems.com", "Organiser One");
        await fixture.SeedUserAsync("part-1", "p1@ems.com", "Participant One");
        await fixture.SeedUserAsync("part-2", "p2@ems.com", "Participant Two");
        var ev = await fixture.SeedEventAsync("org-1", capacity: 2, status: EventStatus.Published);

        var ownerController = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-1", "Participant")
        };
        var createResult = await ownerController.CreateBooking(new CreateBookingDto { EventId = ev.Id });
        var bookingDto = Assert.IsType<BookingDto>(Assert.IsType<CreatedAtActionResult>(createResult.Result).Value);

        var otherController = new BookingsController(fixture.Context)
        {
            ControllerContext = TestDbFixture.CreateUserContext("part-2", "Participant")
        };
        var cancelResult = await otherController.CancelBooking(bookingDto.Id);

        Assert.IsType<ForbidResult>(cancelResult);
    }
}
