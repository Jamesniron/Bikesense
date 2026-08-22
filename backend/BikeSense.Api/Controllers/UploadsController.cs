using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace BikeSense.Api.Controllers
{
    /// <summary>
    /// Stores listing photos on disk under wwwroot/uploads and returns their public
    /// paths. Files live next to the app so the whole stack stays offline-friendly.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    public class UploadsController : ControllerBase
    {
        private const long MaxBytesPerFile = 5 * 1024 * 1024; // 5 MB
        private static readonly string[] AllowedExtensions = { ".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf" };

        private readonly IWebHostEnvironment _environment;

        public UploadsController(IWebHostEnvironment environment)
        {
            _environment = environment;
        }

        [Authorize]
        [HttpPost("images")]
        [RequestSizeLimit(30 * 1024 * 1024)]
        public async Task<ActionResult<IEnumerable<string>>> UploadImages([FromForm] List<IFormFile> files)
        {
            if (files == null || files.Count == 0)
            {
                return BadRequest("No files were uploaded.");
            }

            var uploadsRoot = Path.Combine(_environment.ContentRootPath, "wwwroot", "uploads");
            Directory.CreateDirectory(uploadsRoot);

            var urls = new List<string>();

            foreach (var file in files)
            {
                if (file.Length == 0) continue;

                if (file.Length > MaxBytesPerFile)
                {
                    return BadRequest($"'{file.FileName}' exceeds the 5 MB per-image limit.");
                }

                var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
                if (!AllowedExtensions.Contains(extension))
                {
                    return BadRequest($"'{file.FileName}' is not an accepted image type ({string.Join(", ", AllowedExtensions)}).");
                }

                // Never trust the client filename on disk - generate our own
                var storedName = $"{Guid.NewGuid():N}{extension}";
                var absolutePath = Path.Combine(uploadsRoot, storedName);

                await using (var stream = System.IO.File.Create(absolutePath))
                {
                    await file.CopyToAsync(stream);
                }

                // Absolute so the Angular dev server (different origin) can display it;
                // BikesController strips this prefix again before persisting.
                urls.Add($"{Request.Scheme}://{Request.Host}/uploads/{storedName}");
            }

            if (urls.Count == 0)
            {
                return BadRequest("No usable image files were uploaded.");
            }

            return Ok(urls);
        }
    }
}
