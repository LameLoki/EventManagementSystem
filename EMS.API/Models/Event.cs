using System.ComponentModel.DataAnnotations;

namespace EMS.API.Models;

public class Event
{
    public int Id { get; set; }

    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    public DateTime EventDate { get; set; }

    [Required]
    [MaxLength(300)]
    public string Location { get; set; } = string.Empty;

    public int Capacity { get; set; }

    public int AvailableSeats { get; set; }

    public EventStatus Status { get; set; } = EventStatus.Draft;

    [Required]
    public string OrganiserId { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ApplicationUser Organiser { get; set; } = null!;

    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
}
