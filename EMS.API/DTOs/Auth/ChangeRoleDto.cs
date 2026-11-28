using System.ComponentModel.DataAnnotations;

namespace EMS.API.DTOs.Auth;

public class ChangeRoleDto : IValidatableObject
{
    [Required(ErrorMessage = "User ID is required.")]
    public string UserId { get; set; } = string.Empty;

    public string NewRole { get; set; } = string.Empty;

    public string? Role { get; set; }

    public string ResolvedRole => !string.IsNullOrWhiteSpace(NewRole) ? NewRole : (Role ?? string.Empty);

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(ResolvedRole))
        {
            yield return new ValidationResult(
                "New role is required.",
                new[] { nameof(NewRole) });
        }
    }
}
