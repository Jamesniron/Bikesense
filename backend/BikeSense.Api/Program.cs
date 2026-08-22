using System;
using System.Text;
using BikeSense.Api.Core.Interfaces;
using BikeSense.Api.Core.Services;
using BikeSense.Api.Infrastructure.Data;
using BikeSense.Api.Infrastructure.Repositories;
using BikeSense.Api.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

// wwwroot must exist BEFORE CreateBuilder: WebRootPath is resolved during builder
// construction, and if the folder is missing at that moment the web root stays null
// and UseStaticFiles silently serves nothing (uploaded photos would 404).
Directory.CreateDirectory(Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads"));

var builder = WebApplication.CreateBuilder(args);

// 1. Database Configuration - SQLite file stored alongside the app content root.
// Deliberately read from a SQLite-specific key: "DefaultConnection" may still hold a
// legacy SQL Server string (e.g. from dotnet user-secrets) that this provider can't parse.
var connectionString = builder.Configuration.GetConnectionString("SqliteConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    var dbPath = Path.Combine(builder.Environment.ContentRootPath, "bikesense.db");
    connectionString = $"Data Source={dbPath}";
}

builder.Services.AddDbContext<BikeSenseDbContext>(options =>
{
    options.UseSqlite(connectionString);
    options.ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning));
});
Console.WriteLine($"Database configured: SQLite ({connectionString})");

// 2. Repository & Services Dependency Injection
builder.Services.AddScoped<IBikeRepository, BikeRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<ITokenService, TokenService>();

// Register Http Client configuration for Python ML service calls
var mlServiceBaseUrl = builder.Configuration["MlService:BaseUrl"] ?? "http://localhost:8000/";

builder.Services.AddHttpClient<IValuationService, ValuationService>(client =>
{
    client.BaseAddress = new Uri(mlServiceBaseUrl);
});

builder.Services.AddHttpClient("MlServiceClient", client =>
{
    client.BaseAddress = new Uri(mlServiceBaseUrl);
});

// 3. JWT Authentication Setup
var jwtKey = builder.Configuration["Jwt:Key"] ?? "super_secret_long_key_for_bikesense_platform_development_secret_key";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "BikeSense";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "BikeSenseClient";

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

// 4. Swagger Generation with JWT Bearer Security Spec
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "BikeSense AI API Core", Version = "v1" });
    
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Example: \"Authorization: Bearer {token}\"",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                },
                Scheme = "oauth2",
                Name = "Bearer",
                In = ParameterLocation.Header
            },
            new List<string>()
        }
    });
});

// CORS Config
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.AllowAnyHeader()
              .AllowAnyMethod()
              .AllowAnyOrigin();
    });
});

var app = builder.Build();

// 5. Seed Core Roles & Initial Listings Data
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<BikeSenseDbContext>();

    // Ensure database and schema are created
    context.Database.EnsureCreated();

    // Seed initial users and bikes if DB is empty
    DbInitializer.SeedData(context);
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment() || true) // Enable swagger globally for prototype accessibility
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "BikeSense AI API Core v1");
        c.RoutePrefix = "swagger"; // Exposed at /swagger root
    });
}

app.UseCors("CorsPolicy");

// Static assets (including uploaded photos) are served before auth so images
// resolve without a token, and before the endpoints so real files win over the
// SPA fallback below.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Deep-link support for the built Angular app: any unmatched path returns
// index.html so the client router can handle it (e.g. /admin/motorcycles).
// API and upload paths are excluded so a bad URL there returns a real 404
// instead of a page of HTML that the caller would try to parse as JSON.
app.MapFallbackToFile("index.html").Add(builder =>
{
    var next = builder.RequestDelegate!;
    builder.RequestDelegate = async context =>
    {
        var path = context.Request.Path;
        if (path.StartsWithSegments("/api") || path.StartsWithSegments("/uploads"))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }
        await next(context);
    };
});

app.Run();
