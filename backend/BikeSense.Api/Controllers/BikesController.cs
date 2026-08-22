using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using BikeSense.Api.Core.DTOs;
using BikeSense.Api.Core.Entities;
using BikeSense.Api.Core.Interfaces;
using BikeSense.Api.Core.Mapping;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BikeSense.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BikesController : ControllerBase
    {
        private readonly IBikeRepository _bikeRepository;
        private readonly IUserRepository _userRepository;
        private readonly IValuationService _valuationService;

        public BikesController(IBikeRepository bikeRepository, IUserRepository userRepository, IValuationService valuationService)
        {
            _bikeRepository = bikeRepository;
            _userRepository = userRepository;
            _valuationService = valuationService;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<BikeDto>>> GetBikes(
            [FromQuery] string? brand,
            [FromQuery] string? type,
            [FromQuery] decimal? maxPrice,
            [FromQuery] bool onlyVerified = false,
            [FromQuery] string? status = null,
            [FromQuery] int? sellerId = null,
            [FromQuery] string? model = null,
            [FromQuery] string? sellerCode = null,
            [FromQuery] string? query = null)
        {
            var bikes = await _bikeRepository.GetBikesAsync(brand, type, maxPrice, onlyVerified, status, sellerId, model, sellerCode, query);
            return Ok(bikes.Select(b => BikeMapper.ToDto(b, BaseUrl)));
        }

        [Authorize(Roles = "Administrator")]
        [HttpGet("admin")]
        public async Task<ActionResult<IEnumerable<AdminBikeDto>>> GetAdminBikes(
            [FromQuery] string? brand,
            [FromQuery] string? type,
            [FromQuery] decimal? maxPrice,
            [FromQuery] bool onlyVerified = false,
            [FromQuery] string? status = null,
            [FromQuery] int? sellerId = null,
            [FromQuery] string? model = null,
            [FromQuery] string? sellerCode = null,
            [FromQuery] string? query = null)
        {
            var bikes = await _bikeRepository.GetBikesAsync(brand, type, maxPrice, onlyVerified, status, sellerId, model, sellerCode, query);
            return Ok(bikes.Select(b => BikeMapper.ToAdminDto(b, BaseUrl)));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<BikeDto>> GetBike(int id)
        {
            var bike = await _bikeRepository.GetBikeByIdAsync(id);
            if (bike == null)
            {
                return NotFound("listing not found.");
            }

            // Detail views drive the seller-facing view counter
            bike.Views++;
            await _bikeRepository.SaveAsync();

            return Ok(BikeMapper.ToDto(bike, BaseUrl));
        }

        [Authorize(Roles = "Administrator")]
        [HttpGet("{id}/admin")]
        public async Task<ActionResult<AdminBikeDto>> GetAdminBike(int id)
        {
            var bike = await _bikeRepository.GetBikeByIdAsync(id);
            if (bike == null)
            {
                return NotFound("listing not found.");
            }

            return Ok(BikeMapper.ToAdminDto(bike, BaseUrl));
        }

        [Authorize(Roles = "Administrator")]
        [HttpGet("/api/admin/bikes/{bikeId}/verification")]
        public async Task<ActionResult<AdminBikeDto>> GetBikeVerification(int bikeId)
        {
            var bike = await _bikeRepository.GetBikeByIdAsync(bikeId);
            if (bike == null)
            {
                return NotFound("listing not found.");
            }

            return Ok(BikeMapper.ToAdminDto(bike, BaseUrl));
        }

        [Authorize]
        [HttpPost]
        public async Task<ActionResult<BikeDto>> CreateBike(BikeCreateDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.BikeBookImageUrl))
            {
                return BadRequest("Vehicle Book is required to complete the bike listing.");
            }

            if (string.IsNullOrWhiteSpace(dto.ChassisNumber))
            {
                return BadRequest("Chassis number is required.");
            }

            var normalizedChassis = dto.ChassisNumber.Trim().ToUpperInvariant();
            dto.ChassisNumber = normalizedChassis;

            var existingBikes = await _bikeRepository.GetBikesAsync(null, null, null, false, null, null, null, null, null);
            if (existingBikes.Any(b => !string.IsNullOrEmpty(b.ChassisNumber) && b.ChassisNumber.Trim().Equals(normalizedChassis, StringComparison.OrdinalIgnoreCase)))
            {
                return BadRequest("A bike with this Chassis Number already exists.");
            }

            if (dto.ImageUrls == null || dto.ImageUrls.Length < 3)
            {
                return BadRequest("Please upload at least 3 bike photos.");
            }

            var userId = GetCurrentUserId();
            if (userId == null)
            {
                return Unauthorized();
            }

            var user = await _userRepository.GetUserByIdAsync(userId.Value);
            if (user == null)
            {
                return Unauthorized("User profile not found.");
            }

            var bike = new Bike
            {
                SellerId = userId.Value,
                IsSuspicious = await DetectSuspiciousAsync(dto),
                Status = "Pending"
            };

            ApplyDto(bike, dto);
            ReplaceImages(bike, dto.ImageUrls, BaseUrl);

            await _bikeRepository.AddBikeAsync(bike);
            try
            {
                if (!await _bikeRepository.SaveAsync())
                {
                    return BadRequest("Failed to save listing changes.");
                }
            }
            catch (Microsoft.EntityFrameworkCore.DbUpdateException)
            {
                return BadRequest("A bike with this Chassis Number already exists.");
            }

            bike.Seller = user;
            return CreatedAtAction(nameof(GetBike), new { id = bike.Id }, BikeMapper.ToDto(bike, BaseUrl));
        }

        [Authorize]
        [HttpPut("{id}")]
        public async Task<ActionResult<BikeDto>> UpdateBike(int id, BikeCreateDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.BikeBookImageUrl))
            {
                return BadRequest("Vehicle Book is required to complete the bike listing.");
            }

            if (string.IsNullOrWhiteSpace(dto.ChassisNumber))
            {
                return BadRequest("Chassis number is required.");
            }

            var normalizedChassis = dto.ChassisNumber.Trim().ToUpperInvariant();
            dto.ChassisNumber = normalizedChassis;

            var existingBikes = await _bikeRepository.GetBikesAsync(null, null, null, false, null, null, null, null, null);
            if (existingBikes.Any(b => b.Id != id && !string.IsNullOrEmpty(b.ChassisNumber) && b.ChassisNumber.Trim().Equals(normalizedChassis, StringComparison.OrdinalIgnoreCase)))
            {
                return BadRequest("A bike with this Chassis Number already exists.");
            }

            if (dto.ImageUrls != null && dto.ImageUrls.Length > 0 && dto.ImageUrls.Length < 3)
            {
                return BadRequest("Please upload at least 3 bike photos.");
            }

            var bike = await _bikeRepository.GetBikeByIdAsync(id);
            if (bike == null)
            {
                return NotFound("listing not found.");
            }

            var authResult = await AuthorizeOwnerOrAdminAsync(bike);
            if (authResult != null)
            {
                return authResult;
            }

            ApplyDto(bike, dto);
            bike.IsSuspicious = await DetectSuspiciousAsync(dto);

            if (dto.ImageUrls != null && dto.ImageUrls.Length > 0)
            {
                ReplaceImages(bike, dto.ImageUrls, BaseUrl);
            }

            try
            {
                await _bikeRepository.SaveAsync();
            }
            catch (Microsoft.EntityFrameworkCore.DbUpdateException)
            {
                return BadRequest("A bike with this Chassis Number already exists.");
            }

            return Ok(BikeMapper.ToDto(bike, BaseUrl));
        }

        /// <summary>Moderation + lifecycle transitions (Pending/Active/Rejected/Sold/Archived).</summary>
        [Authorize]
        [HttpPatch("{id}/status")]
        public async Task<ActionResult<BikeDto>> UpdateStatus(int id, BikeStatusUpdateDto dto)
        {
            var allowed = new[] { "Pending", "Active", "Rejected", "Sold", "Archived" };
            if (!allowed.Contains(dto.Status, StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest($"Status must be one of: {string.Join(", ", allowed)}.");
            }

            var bike = await _bikeRepository.GetBikeByIdAsync(id);
            if (bike == null)
            {
                return NotFound("listing not found.");
            }

            var isAdmin = await CurrentUserIsAdminAsync();

            // Approving/rejecting is an admin-only decision; sellers may only
            // archive or mark their own listing sold.
            if (!isAdmin)
            {
                var authResult = await AuthorizeOwnerOrAdminAsync(bike);
                if (authResult != null)
                {
                    return authResult;
                }

                var sellerAllowed = new List<string> { "Sold", "Archived", "Pending" };

                // Restoring a listing they had archived is fine - it was approved once
                // already. Going Pending -> Active would be self-approval, so it isn't.
                if (bike.Status.Equals("Archived", StringComparison.OrdinalIgnoreCase))
                {
                    sellerAllowed.Add("Active");
                }

                if (!sellerAllowed.Contains(dto.Status, StringComparer.OrdinalIgnoreCase))
                {
                    return Forbid();
                }
            }

            bike.Status = allowed.First(s => s.Equals(dto.Status, StringComparison.OrdinalIgnoreCase));
            await _bikeRepository.SaveAsync();

            return Ok(BikeMapper.ToDto(bike, BaseUrl));
        }

        [Authorize]
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteBike(int id)
        {
            var bike = await _bikeRepository.GetBikeByIdAsync(id);
            if (bike == null)
            {
                return NotFound();
            }

            var authResult = await AuthorizeOwnerOrAdminAsync(bike);
            if (authResult != null)
            {
                return authResult;
            }

            await _bikeRepository.DeleteBikeAsync(id);
            await _bikeRepository.SaveAsync();

            return NoContent();
        }

        // ─── Helpers ──────────────────────────────────────────────────────────

        /// <summary>Origin of the current request, used to absolutise stored image paths.</summary>
        private string BaseUrl => $"{Request.Scheme}://{Request.Host}";

        private int? GetCurrentUserId()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out var userId))
            {
                return null;
            }
            return userId;
        }

        private async Task<bool> CurrentUserIsAdminAsync()
        {
            var userId = GetCurrentUserId();
            if (userId == null) return false;

            var user = await _userRepository.GetUserByIdAsync(userId.Value);
            return user?.Roles.Any(r => r.Name.Equals("Administrator", StringComparison.OrdinalIgnoreCase)) ?? false;
        }

        /// <summary>Returns null when the caller may mutate this listing, otherwise the failing result.</summary>
        private async Task<ActionResult?> AuthorizeOwnerOrAdminAsync(Bike bike)
        {
            var userId = GetCurrentUserId();
            if (userId == null)
            {
                return Unauthorized();
            }

            if (bike.SellerId == userId.Value)
            {
                return null;
            }

            return await CurrentUserIsAdminAsync() ? null : Forbid();
        }

        private void ApplyDto(Bike bike, BikeCreateDto dto)
        {
            bike.Title = dto.Title;
            bike.Brand = dto.Brand;
            bike.Model = dto.Model;
            bike.Variant = dto.Variant;
            bike.BikeType = dto.BikeType;
            bike.Year = dto.Year;
            bike.RegYear = dto.RegYear;
            bike.Mileage = dto.Mileage;
            bike.EngineCC = dto.EngineCC;
            bike.FuelType = dto.FuelType;
            bike.Transmission = dto.Transmission;
            bike.Color = dto.Color;
            bike.Price = dto.Price;
            bike.Condition = dto.Condition;
            bike.OwnerCount = dto.OwnerCount;
            bike.Insurance = dto.Insurance;
            bike.Registration = dto.Registration;
            bike.ServiceHistory = dto.ServiceHistory;
            bike.AccidentHistory = dto.AccidentHistory;
            bike.Description = dto.Description;
            bike.Location = dto.Location;
            bike.ChassisNumber = dto.ChassisNumber;
            bike.EngineNumber = dto.EngineNumber;
            if (!string.IsNullOrEmpty(dto.BikeBookImageUrl))
            {
                bike.BikeBookImageUrl = BikeMapper.ToRelativeUrl(dto.BikeBookImageUrl, BaseUrl);
            }
            bike.AdditionalFeatures = BikeMapper.SerializeFeatures(dto.AdditionalFeatures);
        }

        private static void ReplaceImages(Bike bike, string[]? imageUrls, string? baseUrl)
        {
            bike.BikeImages.Clear();

            // No substitute stock photo: a listing without photos returns an empty
            // gallery and the client shows a neutral placeholder, so buyers are never
            // shown an image of a different motorcycle.
            var urls = imageUrls ?? Array.Empty<string>();

            var isFirst = true;
            foreach (var url in urls)
            {
                // Strip our own origin so the stored path stays host-independent
                bike.BikeImages.Add(new BikeImage
                {
                    ImageUrl = BikeMapper.ToRelativeUrl(url, baseUrl),
                    IsPrimary = isFirst
                });
                isFirst = false;
            }
        }

        /// <summary>Baseline rules plus an AI cross-check against the ML valuation service.</summary>
        private async Task<bool> DetectSuspiciousAsync(BikeCreateDto dto)
        {
            var isSuspicious = (dto.Mileage < 500 && (DateTime.UtcNow.Year - dto.Year) > 5) || dto.Price < 50000;

            try
            {
                var valuationReq = new ValuationRequestDto
                {
                    Brand = dto.Brand,
                    Model = dto.Model,
                    Year = dto.Year,
                    Mileage = dto.Mileage,
                    EngineCC = dto.EngineCC,
                    Condition = dto.Condition,
                    OwnerCount = dto.OwnerCount,
                    ServiceHistory = dto.ServiceHistory,
                    AccidentHistory = dto.AccidentHistory
                };

                var aiValuation = await _valuationService.ValuationDiagnosticAsync(valuationReq, dto.Price);

                // Listed far below the AI's bargain estimate is a classic scam signal
                if (aiValuation != null && dto.Price < (aiValuation.SuggestedBargainPrice * 0.70m))
                {
                    isSuspicious = true;
                }
            }
            catch (Exception)
            {
                // ML service is optional; fall back to the baseline rules
            }

            return isSuspicious;
        }
    }
}
