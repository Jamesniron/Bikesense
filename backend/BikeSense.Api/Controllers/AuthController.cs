using System;
using System.Threading.Tasks;
using BikeSense.Api.Core.DTOs;
using BikeSense.Api.Core.Entities;
using BikeSense.Api.Core.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace BikeSense.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IUserRepository _userRepository;
        private readonly ITokenService _tokenService;
        private readonly PasswordHasher<User> _passwordHasher;

        public AuthController(IUserRepository userRepository, ITokenService tokenService)
        {
            _userRepository = userRepository;
            _tokenService = tokenService;
            _passwordHasher = new PasswordHasher<User>();
        }

        [HttpPost("register")]
        public async Task<ActionResult<AuthResponseDto>> Register(UserRegisterDto dto)
        {
            if (await _userRepository.GetUserByEmailAsync(dto.Email) != null)
            {
                return BadRequest("Email is already registered.");
            }

            var role = await _userRepository.GetRoleByNameAsync(dto.Role);
            if (role == null)
            {
                return BadRequest($"Specified role '{dto.Role}' is invalid.");
            }

            var user = new User
            {
                FullName = dto.FullName,
                Email = dto.Email,
                PhoneNumber = dto.PhoneNumber,
                IsVerified = true // Automate verification for prototype speed
            };

            user.PasswordHash = _passwordHasher.HashPassword(user, dto.Password);
            user.Roles.Add(role);

            // Store the recovery challenge so this account can self-serve a reset later
            if (!string.IsNullOrWhiteSpace(dto.SecurityQuestion) && !string.IsNullOrWhiteSpace(dto.SecurityAnswer))
            {
                user.SecurityQuestion = dto.SecurityQuestion;
                user.SecurityAnswerHash = _passwordHasher.HashPassword(user, NormalizeAnswer(dto.SecurityAnswer));
            }

            // If registering as a Dealer, seed empty dealer metrics
            if (dto.Role.Equals("Dealer", StringComparison.OrdinalIgnoreCase))
            {
                user.DealerMetric = new DealerMetric
                {
                    ViewsCount = 0,
                    SalesCount = 0,
                    TotalRevenue = 0.00m
                };
            }

            await _userRepository.AddUserAsync(user);
            await _userRepository.SaveAsync();

            if (string.IsNullOrEmpty(user.SellerCode))
            {
                user.SellerCode = $"SLR-{user.Id:D6}";
                await _userRepository.SaveAsync();
            }

            var token = _tokenService.CreateToken(user);

            return CreatedAtAction(nameof(Login), new AuthResponseDto
            {
                Token = token,
                UserId = user.Id,
                Email = user.Email,
                FullName = user.FullName,
                Role = dto.Role,
                SellerCode = user.SellerCode
            });
        }

        [HttpPost("login")]
        public async Task<ActionResult<AuthResponseDto>> Login(UserLoginDto dto)
        {
            var user = await _userRepository.GetUserByEmailAsync(dto.Email);
            if (user == null || string.IsNullOrEmpty(user.PasswordHash))
            {
                return Unauthorized("Invalid email credentials.");
            }

            var result = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, dto.Password);
            if (result == PasswordVerificationResult.Failed)
            {
                return Unauthorized("Invalid password credentials.");
            }

            // Suspending an account from the admin panel must actually block sign-in
            if (user.Status.Equals("Suspended", StringComparison.OrdinalIgnoreCase))
            {
                return Unauthorized("This account has been suspended. Please contact support.");
            }

            if (string.IsNullOrEmpty(user.SellerCode))
            {
                user.SellerCode = $"SLR-{user.Id:D6}";
                await _userRepository.SaveAsync();
            }

            var token = _tokenService.CreateToken(user);

            // Get primary role name
            var roleName = "Buyer";
            foreach (var r in user.Roles)
            {
                roleName = r.Name; // Use last found role
            }

            return Ok(new AuthResponseDto
            {
                Token = token,
                UserId = user.Id,
                Email = user.Email,
                FullName = user.FullName,
                Role = roleName,
                SellerCode = user.SellerCode
            });
        }

        /// <summary>
        /// Step 1 of the offline password reset: hand back the account's security
        /// question so the client can challenge the user.
        /// </summary>
        [HttpPost("forgot-password/lookup")]
        public async Task<ActionResult<ForgotPasswordLookupResultDto>> ForgotPasswordLookup(ForgotPasswordLookupDto dto)
        {
            var user = await _userRepository.GetUserByEmailAsync(dto.Email);
            if (user == null || string.IsNullOrEmpty(user.SecurityQuestion))
            {
                return NotFound("No security question is set up for this account.");
            }

            return Ok(new ForgotPasswordLookupResultDto { SecurityQuestion = user.SecurityQuestion });
        }

        /// <summary>Step 2: verify the answer and set the new password.</summary>
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword(ResetPasswordDto dto)
        {
            var user = await _userRepository.GetUserByEmailAsync(dto.Email);
            if (user == null || string.IsNullOrEmpty(user.SecurityAnswerHash))
            {
                return BadRequest("Password reset is not available for this account.");
            }

            var check = _passwordHasher.VerifyHashedPassword(
                user, user.SecurityAnswerHash, NormalizeAnswer(dto.SecurityAnswer));

            if (check == PasswordVerificationResult.Failed)
            {
                return Unauthorized("That answer doesn't match our records.");
            }

            user.PasswordHash = _passwordHasher.HashPassword(user, dto.NewPassword);
            await _userRepository.SaveAsync();

            return Ok(new { message = "Password updated successfully." });
        }

        /// <summary>Answers are compared case- and whitespace-insensitively.</summary>
        private static string NormalizeAnswer(string answer) => answer.Trim().ToLowerInvariant();
    }
}
