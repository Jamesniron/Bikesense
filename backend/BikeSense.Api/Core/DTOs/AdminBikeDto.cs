namespace BikeSense.Api.Core.DTOs
{
    /// <summary>
    /// Admin-only view of a motorcycle listing. Carries sensitive verification data
    /// (Chassis Number and Bike Book Document photo URL) that must NEVER be returned
    /// to public, buyer, or non-admin seller endpoints.
    /// </summary>
    public class AdminBikeDto : BikeDto
    {
        public string? ChassisNumber { get; set; }
        public string? EngineNumber { get; set; }
        public string? BikeBookImageUrl { get; set; }
    }
}
