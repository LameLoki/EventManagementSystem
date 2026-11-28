using System.ComponentModel.DataAnnotations;

namespace EMS.API.Models;

public class Booking
{
    public int Id { get; set; }

    public int EventId { get; set; }

    [Required]
    public string UserId { get; set; } = string.Empty;

    public DateTime BookingDate { get; set; } = DateTime.UtcNow;

    public BookingStatus Status { get; set; } = BookingStatus.Confirmed;

    public Event Event { get; set; } = null!;

    public ApplicationUser User { get; set; } = null!;
}
