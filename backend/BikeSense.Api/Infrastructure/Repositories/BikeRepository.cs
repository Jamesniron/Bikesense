using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BikeSense.Api.Core.Entities;
using BikeSense.Api.Core.Interfaces;
using BikeSense.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BikeSense.Api.Infrastructure.Repositories
{
    public class BikeRepository : IBikeRepository
    {
        private readonly BikeSenseDbContext _context;

        public BikeRepository(BikeSenseDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<Bike>> GetBikesAsync(string? brand, string? type, decimal? maxPrice, bool onlyVerified,
            string? status = null, int? sellerId = null, string? model = null, string? sellerCode = null, string? query = null)
        {
            var q = _context.Bikes
                .Include(b => b.BikeImages)
                .Include(b => b.Seller)
                .AsQueryable();

            if (!string.IsNullOrEmpty(brand))
            {
                q = q.Where(b => b.Brand.ToLower() == brand.ToLower());
            }

            if (!string.IsNullOrEmpty(model))
            {
                q = q.Where(b => b.Model.ToLower().Contains(model.ToLower()));
            }

            if (!string.IsNullOrEmpty(type))
            {
                q = q.Where(b => b.BikeType.ToLower() == type.ToLower());
            }

            if (!string.IsNullOrEmpty(sellerCode))
            {
                var codeLower = sellerCode.Trim().ToLower();
                q = q.Where(b => b.Seller != null && b.Seller.SellerCode != null && b.Seller.SellerCode.ToLower() == codeLower);
            }

            if (!string.IsNullOrEmpty(query))
            {
                var searchTerm = query.Trim().ToLower();
                q = q.Where(b =>
                    (b.Seller != null && b.Seller.SellerCode != null && b.Seller.SellerCode.ToLower() == searchTerm) ||
                    b.Brand.ToLower().Contains(searchTerm) ||
                    b.Model.ToLower().Contains(searchTerm) ||
                    b.Title.ToLower().Contains(searchTerm) ||
                    b.BikeType.ToLower().Contains(searchTerm));
            }

            if (maxPrice.HasValue)
            {
                q = q.Where(b => b.Price <= maxPrice.Value);
            }

            if (onlyVerified)
            {
                q = q.Where(b => !b.IsSuspicious);
            }

            if (!string.IsNullOrEmpty(status))
            {
                q = q.Where(b => b.Status.ToLower() == status.ToLower());
            }

            if (sellerId.HasValue)
            {
                q = q.Where(b => b.SellerId == sellerId.Value);
            }

            return await q.OrderByDescending(b => b.CreatedDate).ToListAsync();
        }

        public async Task<Bike?> GetBikeByIdAsync(int id)
        {
            return await _context.Bikes
                .Include(b => b.BikeImages)
                .Include(b => b.Seller)
                .Include(b => b.FraudReports)
                .FirstOrDefaultAsync(b => b.Id == id);
        }

        public async Task AddBikeAsync(Bike bike)
        {
            await _context.Bikes.AddAsync(bike);
        }

        public async Task UpdateBikeAsync(Bike bike)
        {
            _context.Bikes.Update(bike);
            await Task.CompletedTask;
        }

        public async Task DeleteBikeAsync(int id)
        {
            var bike = await _context.Bikes.FindAsync(id);
            if (bike != null)
            {
                _context.Bikes.Remove(bike);
            }
        }

        public async Task<bool> SaveAsync()
        {
            return await _context.SaveChangesAsync() > 0;
        }
    }
}
