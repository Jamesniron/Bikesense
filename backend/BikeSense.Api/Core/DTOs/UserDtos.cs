using System;
using System.ComponentModel.DataAnnotations;

namespace BikeSense.Api.Core.DTOs
{
    /// <summary>Admin-facing view of an account. Never carries password material.</summary>
    public class UserDto
    {
        public int Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = "Buyer";
        public string Status { get; set; } = "Active";
        public string? PhoneNumber { get; set; }
        public bool IsVerified { get; set; }
        public DateTime CreatedDate { get; set; }
        public string? SellerCode { get; set; }
        public int TotalBikesListed { get; set; }
        public int ActiveListings { get; set; }
        public int SoldBikes { get; set; }
    }

    public class UserUpdateDto
    {
        [Required]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        public string? PhoneNumber { get; set; }

        /// <summary>Optional; when supplied the user's single role is replaced.</summary>
        public string? Role { get; set; }
    }

    public class UserStatusUpdateDto
    {
        [Required]
        public string Status { get; set; } = "Active";
    }
}
