namespace EMS.API.DTOs.Reports;

public class PopularEventDto
{
    public int EventId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int BookingsCount { get; set; }
    public int Capacity { get; set; }
}
