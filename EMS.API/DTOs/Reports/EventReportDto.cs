namespace EMS.API.DTOs.Reports;

public class EventReportDto
{
    public string EventTitle { get; set; } = string.Empty;
    public int TotalBookings { get; set; }
    public int Capacity { get; set; }
    public int AvailableSeats { get; set; }
    public double UtilizationPercentage { get; set; }
}
