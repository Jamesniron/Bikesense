using System.ComponentModel.DataAnnotations;

namespace BikeSense.Api.Core.DTOs
{
    public class BikeStatusUpdateDto
    {
        [Required]
        public string Status { get; set; } = string.Empty;

        /// <summary>Optional moderator note, surfaced when a listing is rejected.</summary>
        public string? Reason { get; set; }
    }
}
