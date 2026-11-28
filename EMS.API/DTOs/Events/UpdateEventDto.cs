using System.ComponentModel.DataAnnotations;

namespace EMS.API.DTOs.Events;

public class UpdateEventDto : IValidatableObject
{
    [Required(ErrorMessage = "Event title is required.")]
    [StringLength(200, MinimumLength = 3, ErrorMessage = "Title must be between 3 and 200 characters.")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Event description is required.")]
    [StringLength(2000, MinimumLength = 10, ErrorMessage = "Description must be between 10 and 2000 characters.")]
    public string Description { get; set; } = string.Empty;

    public DateTime EventDate { get; set; }

    public DateTime? Date { get; set; }

    [Required(ErrorMessage = "Location is required.")]
    [StringLength(300, MinimumLength = 2, ErrorMessage = "Location must be between 2 and 300 characters.")]
    public string Location { get; set; } = string.Empty;

    [Required(ErrorMessage = "Capacity is required.")]
    [Range(1, 100000, ErrorMessage = "Capacity must be between 1 and 100,000.")]
    public int Capacity { get; set; }

    public DateTime ResolvedEventDate => EventDate != default ? EventDate : (Date ?? default);

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ResolvedEventDate == default)
        {
            yield return new ValidationResult(
                "Event date is required.",
                new[] { nameof(EventDate) });
        }
    }
}
