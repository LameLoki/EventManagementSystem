using System.ComponentModel.DataAnnotations;

namespace EMS.API.DTOs.Bookings;

public class CreateBookingDto
{
    [Required(ErrorMessage = "Event ID is required.")]
    [Range(1, int.MaxValue, ErrorMessage = "Event ID must be a positive integer.")]
    public int EventId { get; set; }
}
