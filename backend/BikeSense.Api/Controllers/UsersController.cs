using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using BikeSense.Api.Core.DTOs;
using BikeSense.Api.Core.Entities;
using BikeSense.Api.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BikeSense.Api.Controllers
{
    /// <summary>Admin-only account management. Every action requires the Administrator role.</summary>
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Administrator")]
    public class UsersController : ControllerBase
    {
        private readonly IUserRepository _userRepository;

        public UsersController(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<UserDto>>> GetUsers()
        {
            var users = await _userRepository.GetAllUsersAsync();
            return Ok(users.Select(ToDto));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<UserDto>> GetUser(int id)
        {
            var user = await _userRepository.GetUserByIdAsync(id);
            if (user == null)
            {
                return NotFound("User not found.");
            }
            return Ok(ToDto(user));
        }

        [HttpPut("{id}")]
        public async Task<ActionResult<UserDto>> UpdateUser(int id, UserUpdateDto dto)
        {
            var user = await _userRepository.GetUserByIdAsync(id);
            if (user == null)
            {
                return NotFound("User not found.");
            }

            // Email is the login identifier, so it has to stay unique
            if (!user.Email.Equals(dto.Email, StringComparison.OrdinalIgnoreCase))
            {
                var existing = await _userRepository.GetUserByEmailAsync(dto.Email);
                if (existing != null && existing.Id != id)
                {
                    return Conflict("Another account already uses that email address.");
                }
            }

            user.FullName = dto.FullName;
            user.Email = dto.Email;
            user.PhoneNumber = dto.PhoneNumber;

            if (!string.IsNullOrWhiteSpace(dto.Role))
            {
                var role = await _userRepository.GetRoleByNameAsync(dto.Role);
                if (role == null)
                {
                    return BadRequest($"Unknown role '{dto.Role}'.");
                }
                user.Roles.Clear();
                user.Roles.Add(role);
            }

            await _userRepository.SaveAsync();
            return Ok(ToDto(user));
        }

        [HttpPatch("{id}/status")]
        public async Task<ActionResult<UserDto>> UpdateStatus(int id, UserStatusUpdateDto dto)
        {
            if (!dto.Status.Equals("Active", StringComparison.OrdinalIgnoreCase) &&
                !dto.Status.Equals("Suspended", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest("Status must be either 'Active' or 'Suspended'.");
            }

            var user = await _userRepository.GetUserByIdAsync(id);
            if (user == null)
            {
                return NotFound("User not found.");
            }

            if (id == GetCurrentUserId())
            {
                return BadRequest("You cannot change the status of your own account.");
            }

            user.Status = dto.Status.Equals("Suspended", StringComparison.OrdinalIgnoreCase) ? "Suspended" : "Active";
            await _userRepository.SaveAsync();

            return Ok(ToDto(user));
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            var user = await _userRepository.GetUserByIdAsync(id);
            if (user == null)
            {
                return NotFound("User not found.");
            }

            // Guard rails: an admin must not be able to lock everyone out
            if (id == GetCurrentUserId())
            {
                return BadRequest("You cannot delete your own account.");
            }

            var isTargetAdmin = user.Roles.Any(r => r.Name.Equals("Administrator", StringComparison.OrdinalIgnoreCase));
            if (isTargetAdmin)
            {
                var admins = (await _userRepository.GetAllUsersAsync())
                    .Count(u => u.Roles.Any(r => r.Name.Equals("Administrator", StringComparison.OrdinalIgnoreCase)));
                if (admins <= 1)
                {
                    return BadRequest("Cannot delete the last remaining administrator account.");
                }
            }

            // Bikes cascade-delete via the Bike -> Seller relationship
            await _userRepository.DeleteUserAsync(user);
            await _userRepository.SaveAsync();

            return NoContent();
        }

        private int? GetCurrentUserId()
        {
            var raw = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return int.TryParse(raw, out var id) ? id : null;
        }

        private static UserDto ToDto(User user) => new UserDto
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Roles.FirstOrDefault()?.Name ?? "Buyer",
            Status = user.Status,
            PhoneNumber = user.PhoneNumber,
            IsVerified = user.IsVerified,
            CreatedDate = user.CreatedDate
        };
    }
}
