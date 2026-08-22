namespace BikeSense.Api.Core.DTOs
{
    public class SellerPublicInfoDto
    {
        public int Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string SellerCode { get; set; } = string.Empty;
        public int BikesListed { get; set; }
    }
}
