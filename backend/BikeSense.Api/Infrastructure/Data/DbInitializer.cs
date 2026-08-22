using System;
using System.Linq;
using BikeSense.Api.Core.Entities;
using BikeSense.Api.Core.Mapping;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BikeSense.Api.Infrastructure.Data
{
    public static class DbInitializer
    {
        // Every demo account shares this recovery challenge so the forgot-password
        // flow is testable out of the box. Answer: "bikesense"
        private const string DemoSecurityQuestion = "What was the name of your first pet?";
        private const string DemoSecurityAnswer = "bikesense";

        public static void SeedData(BikeSenseDbContext context)
        {
            // If already seeded, make sure all users have seller codes
            if (context.Users.Any())
            {
                EnsureSellerCodes(context);
                return;
            }

            var hasher = new PasswordHasher<User>();

            // Get Roles
            var adminRole = context.Roles.FirstOrDefault(r => r.Name == "Administrator");
            var buyerRole = context.Roles.FirstOrDefault(r => r.Name == "Buyer");
            var sellerRole = context.Roles.FirstOrDefault(r => r.Name == "Seller");
            var dealerRole = context.Roles.FirstOrDefault(r => r.Name == "Dealer");

            // 1. Seed admin
            var admin = new User
            {
                FullName = "System Administrator",
                Email = "admin@bikesense.lk",
                PhoneNumber = "+94112233445",
                IsVerified = true,
                Status = "Active",
                CreatedDate = DateTime.UtcNow.AddMonths(-8)
            };
            admin.PasswordHash = hasher.HashPassword(admin, "AdminPass123!");
            ApplyDemoSecurityQuestion(hasher, admin);
            if (adminRole != null) admin.Roles.Add(adminRole);
            context.Users.Add(admin);

            // 2. Seed Seller
            var seller = new User
            {
                FullName = "Rushan Perera",
                Email = "seller@bikesense.lk",
                PhoneNumber = "+94719876543",
                IsVerified = true,
                Status = "Active",
                CreatedDate = DateTime.UtcNow.AddMonths(-6)
            };
            seller.PasswordHash = hasher.HashPassword(seller, "SellerPass123!");
            ApplyDemoSecurityQuestion(hasher, seller);
            if (sellerRole != null) seller.Roles.Add(sellerRole);
            context.Users.Add(seller);

            // 3. Seed Dealer
            var dealer = new User
            {
                FullName = "Apex Auto Dealers",
                Email = "dealer@bikesense.lk",
                PhoneNumber = "+94112998877",
                IsVerified = true,
                Status = "Active",
                CreatedDate = DateTime.UtcNow.AddMonths(-5)
            };
            dealer.PasswordHash = hasher.HashPassword(dealer, "DealerPass123!");
            ApplyDemoSecurityQuestion(hasher, dealer);
            if (dealerRole != null) dealer.Roles.Add(dealerRole);

            // Seed dealer metrics
            dealer.DealerMetric = new DealerMetric
            {
                ViewsCount = 4920,
                SalesCount = 18,
                TotalRevenue = 8400000.00m
            };
            context.Users.Add(dealer);

            // 4. Seed Buyer
            var buyer = new User
            {
                FullName = "Nimna Silva",
                Email = "buyer@bikesense.lk",
                PhoneNumber = "+94773829103",
                IsVerified = true,
                Status = "Active",
                CreatedDate = DateTime.UtcNow.AddMonths(-3)
            };
            buyer.PasswordHash = hasher.HashPassword(buyer, "BuyerPass123!");
            ApplyDemoSecurityQuestion(hasher, buyer);
            if (buyerRole != null) buyer.Roles.Add(buyerRole);
            context.Users.Add(buyer);

            // 5. A suspended account, so the admin panel has something to demonstrate
            var suspended = new User
            {
                FullName = "Fake Account User",
                Email = "fakeuser@domain.com",
                PhoneNumber = "+94709823412",
                IsVerified = false,
                Status = "Suspended",
                CreatedDate = DateTime.UtcNow.AddMonths(-2)
            };
            suspended.PasswordHash = hasher.HashPassword(suspended, "FakePass123!");
            if (sellerRole != null) suspended.Roles.Add(sellerRole);
            context.Users.Add(suspended);

            context.SaveChanges();

            // 6. Seed initial Bike listings
            var bike1 = new Bike
            {
                Title = "Honda Dio 2018 Blue Excellent Condition",
                Brand = "Honda",
                Model = "Dio",
                Variant = "DLX",
                BikeType = "Scooters",
                Year = 2018,
                RegYear = 2018,
                Mileage = 24000,
                EngineCC = 110,
                FuelType = "Petrol",
                Transmission = "Auto",
                Color = "Blue",
                Price = 420000m,
                Condition = "Excellent",
                OwnerCount = 1,
                Insurance = "Full Option",
                Registration = "Registered",
                ServiceHistory = "Full",
                AccidentHistory = "None",
                Description = "A highly reliable Honda Dio scooter. Used by a school teacher, well maintained with full service records from Stafford Motors. Tires are brand new. Fuel economy is amazing (55km/liter).",
                Location = "Gampaha",
                SellerId = seller.Id,
                IsSuspicious = false,
                Status = "Active",
                ChassisNumber = "ME4JF56A9J810332",
                EngineNumber = "JF56E-8291032",
                Views = 142,
                WishlistCount = 12,
                AdditionalFeatures = BikeMapper.SerializeFeatures(new[] { "Tubeless Tyres", "Alloy Wheels", "Digital Console" }),
                CreatedDate = DateTime.UtcNow.AddDays(-5)
            };
            bike1.BikeImages.Add(new BikeImage
            {
                ImageUrl = "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&q=80&w=800",
                IsPrimary = true
            });
            context.Bikes.Add(bike1);

            var bike2 = new Bike
            {
                Title = "Bajaj Pulsar 150 Neon Edition 2020",
                Brand = "Bajaj",
                Model = "Pulsar",
                Variant = "Neon",
                BikeType = "Motorbikes",
                Year = 2020,
                RegYear = 2020,
                Mileage = 18000,
                EngineCC = 150,
                FuelType = "Petrol",
                Transmission = "Manual",
                Color = "Red",
                Price = 580000m,
                Condition = "Good",
                OwnerCount = 2,
                Insurance = "Third Party",
                Registration = "Registered",
                ServiceHistory = "Partial",
                AccidentHistory = "None",
                Description = "Smooth riding Pulsar 150, Neon edition. Engine is in perfect running condition. Rear tire changes are due in 4000km. Front tire replaced recently. All lights and sensors are working.",
                Location = "Colombo",
                SellerId = seller.Id,
                IsSuspicious = false,
                Status = "Active",
                ChassisNumber = "MD2A11CY3L910243",
                EngineNumber = "DJX150-109283",
                Views = 290,
                WishlistCount = 24,
                AdditionalFeatures = BikeMapper.SerializeFeatures(new[] { "LED DRLs", "Split Seats", "Engine Kill Switch" }),
                CreatedDate = DateTime.UtcNow.AddDays(-2)
            };
            bike2.BikeImages.Add(new BikeImage
            {
                ImageUrl = "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&q=80&w=800",
                IsPrimary = true
            });
            context.Bikes.Add(bike2);

            var bike3 = new Bike
            {
                Title = "Yamaha FZ Version 3.0 (ABS) 2021",
                Brand = "Yamaha",
                Model = "FZ",
                Variant = "Version 3",
                BikeType = "Motorbikes",
                Year = 2021,
                RegYear = 2021,
                Mileage = 12000,
                EngineCC = 149,
                FuelType = "Petrol",
                Transmission = "Manual",
                Color = "Matt Black",
                Price = 790000m,
                Condition = "Excellent",
                OwnerCount = 1,
                Insurance = "Full Option",
                Registration = "Registered",
                ServiceHistory = "Full",
                AccidentHistory = "None",
                Description = "Beautiful matt black Yamaha FZ V3. Very low mileage (mostly used for short weekend rides). ABS works perfectly. Fuel economy is around 48 km/l. Carefully ridden, stored indoors.",
                Location = "Kandy",
                SellerId = dealer.Id,
                IsSuspicious = false,
                Status = "Active",
                ChassisNumber = "ME1RG06A5J029312",
                EngineNumber = "G3J4E-029412",
                Views = 450,
                WishlistCount = 45,
                AdditionalFeatures = BikeMapper.SerializeFeatures(new[] { "Single-Channel ABS", "Fuel Injection", "LED Headlight" }),
                CreatedDate = DateTime.UtcNow.AddDays(-1)
            };
            bike3.BikeImages.Add(new BikeImage
            {
                ImageUrl = "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&q=80&w=800",
                IsPrimary = true
            });
            context.Bikes.Add(bike3);

            // A pending listing gives the admin moderation queue something to act on
            var bike4 = new Bike
            {
                Title = "TVS Apache RTR 160 4V 2022",
                Brand = "TVS",
                Model = "Apache",
                Variant = "RTR 160 4V",
                BikeType = "Motorbikes",
                Year = 2022,
                RegYear = 2022,
                Mileage = 8000,
                EngineCC = 160,
                FuelType = "Petrol",
                Transmission = "Manual",
                Color = "Racing Red",
                Price = 720000m,
                Condition = "Excellent",
                OwnerCount = 1,
                Insurance = "Full Option",
                Registration = "Registered",
                ServiceHistory = "Full",
                AccidentHistory = "None",
                Description = "Almost new TVS Apache 160 4V. Fully loaded spec with riding modes and Bluetooth connectivity.",
                Location = "Colombo",
                SellerId = dealer.Id,
                IsSuspicious = false,
                Status = "Pending",
                ChassisNumber = "MD3TR45A8K290483",
                EngineNumber = "RTR160-281032",
                Views = 12,
                WishlistCount = 1,
                AdditionalFeatures = BikeMapper.SerializeFeatures(new[] { "Riding Modes", "SmartXonnect Bluetooth", "GTT Tech" }),
                CreatedDate = DateTime.UtcNow.AddDays(-10)
            };
            bike4.BikeImages.Add(new BikeImage
            {
                ImageUrl = "https://images.unsplash.com/photo-1558981359-219d6364c9c8?auto=format&fit=crop&q=80&w=800",
                IsPrimary = true
            });
            context.Bikes.Add(bike4);

            // A flagged listing exercises the fraud-alert surfaces
            var bike5 = new Bike
            {
                Title = "Suzuki Gixxer SF 2020 Blue",
                Brand = "Suzuki",
                Model = "Gixxer",
                Variant = "SF",
                BikeType = "Motorbikes",
                Year = 2020,
                RegYear = 2020,
                Mileage = 22000,
                EngineCC = 155,
                FuelType = "Petrol",
                Transmission = "Manual",
                Color = "Blue Pearl",
                Price = 650000m,
                Condition = "Good",
                OwnerCount = 2,
                Insurance = "Third Party",
                Registration = "Registered",
                ServiceHistory = "Partial",
                AccidentHistory = "Minor",
                Description = "Gixxer SF with minor repaired scratches. Running smooth.",
                Location = "Negombo",
                SellerId = seller.Id,
                IsSuspicious = true,
                Status = "Active",
                ChassisNumber = "MD8DF21CYM291830",
                EngineNumber = "GX155-281033",
                Views = 198,
                WishlistCount = 8,
                AdditionalFeatures = BikeMapper.SerializeFeatures(new[] { "Full Fairing", "Clip-on Handlebars", "LED Tail Lamp" }),
                CreatedDate = DateTime.UtcNow.AddDays(-12)
            };
            bike5.BikeImages.Add(new BikeImage
            {
                ImageUrl = "https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&q=80&w=800",
                IsPrimary = true
            });
            context.Bikes.Add(bike5);

            context.SaveChanges();
            EnsureSellerCodes(context);
        }

        public static void EnsureSellerCodes(BikeSenseDbContext context)
        {
            try
            {
                context.Database.ExecuteSqlRaw("ALTER TABLE Users ADD COLUMN SellerCode TEXT;");
            }
            catch { /* Column may already exist */ }

            try
            {
                context.Database.ExecuteSqlRaw("ALTER TABLE Bikes ADD COLUMN BikeBookImageUrl TEXT;");
            }
            catch { /* Column may already exist */ }

            try
            {
                context.Database.ExecuteSqlRaw("CREATE UNIQUE INDEX IF NOT EXISTS IX_Bikes_ChassisNumber ON Bikes(ChassisNumber) WHERE ChassisNumber IS NOT NULL;");
            }
            catch { /* Index may already exist */ }

            try
            {
                var usersWithoutCode = context.Users.Where(u => string.IsNullOrEmpty(u.SellerCode)).ToList();
                if (usersWithoutCode.Any())
                {
                    foreach (var u in usersWithoutCode)
                    {
                        u.SellerCode = $"SLR-{u.Id:D6}";
                    }
                    context.SaveChanges();
                }
            }
            catch { }
        }

        private static void ApplyDemoSecurityQuestion(PasswordHasher<User> hasher, User user)
        {
            user.SecurityQuestion = DemoSecurityQuestion;
            user.SecurityAnswerHash = hasher.HashPassword(user, DemoSecurityAnswer);
        }
    }
}
