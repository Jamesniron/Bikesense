using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using BikeSense.Api.Core.DTOs;
using BikeSense.Api.Core.Entities;

namespace BikeSense.Api.Core.Mapping
{
    /// <summary>
    /// Single place where a Bike entity becomes a BikeDto, so every endpoint
    /// returns the exact same shape to the Angular client.
    /// </summary>
    public static class BikeMapper
    {
        public static BikeDto ToDto(Bike bike)
        {
            return new BikeDto
            {
                Id = bike.Id,
                Title = bike.Title,
                Brand = bike.Brand,
                Model = bike.Model,
                Variant = bike.Variant,
                BikeType = bike.BikeType,
                Year = bike.Year,
                RegYear = bike.RegYear,
                Mileage = bike.Mileage,
                EngineCC = bike.EngineCC,
                FuelType = bike.FuelType,
                Transmission = bike.Transmission,
                Color = bike.Color,
                Price = bike.Price,
                Condition = bike.Condition,
                OwnerCount = bike.OwnerCount,
                Insurance = bike.Insurance,
                Registration = bike.Registration,
                ServiceHistory = bike.ServiceHistory,
                AccidentHistory = bike.AccidentHistory,
                Description = bike.Description,
                Location = bike.Location,
                SellerId = bike.SellerId,
                SellerName = bike.Seller?.FullName ?? "Unknown Seller",
                SellerPhone = bike.Seller?.PhoneNumber ?? "None Provided",
                IsSuspicious = bike.IsSuspicious,
                CreatedDate = bike.CreatedDate,
                ImageUrls = bike.BikeImages
                    .OrderByDescending(img => img.IsPrimary)
                    .Select(img => img.ImageUrl)
                    .ToList(),
                Status = bike.Status,
                ChassisNumber = bike.ChassisNumber,
                EngineNumber = bike.EngineNumber,
                Views = bike.Views,
                WishlistCount = bike.WishlistCount,
                IsFeatured = bike.IsFeatured,
                AdditionalFeatures = DeserializeFeatures(bike.AdditionalFeatures)
            };
        }

        /// <summary>Feature tags are free-form text, so persist them as JSON rather than a delimited string.</summary>
        public static string? SerializeFeatures(string[]? features)
        {
            if (features == null || features.Length == 0) return null;
            return JsonSerializer.Serialize(features);
        }

        public static List<string> DeserializeFeatures(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return new List<string>();
            try
            {
                return JsonSerializer.Deserialize<List<string>>(raw) ?? new List<string>();
            }
            catch (JsonException)
            {
                return new List<string>();
            }
        }
    }
}
