namespace EMS.API.DTOs.Reports;

public class DashboardDto
{
    public int TotalEvents { get; set; }
    public int TotalBookings { get; set; }
    public int TotalUsers { get; set; }
    public int UpcomingEventsCount { get; set; }
    public int UpcomingEvents => UpcomingEventsCount;
}
