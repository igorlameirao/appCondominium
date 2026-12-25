using System.Text;
using AppCondominium.API.Authorization;
using AppCondominium.API.Middleware;
using AppCondominium.API.Routing;
using Microsoft.AspNetCore.Routing;
using AppCondominium.Application.Interfaces;
using AppCondominium.Infrastructure;
using AppCondominium.Infrastructure.Firebase;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc.Authorization;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.OpenApi.Models;
using System.Threading.RateLimiting;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using AppCondominium.API.Services;

var builder = WebApplication.CreateBuilder(args);

if (builder.Environment.IsDevelopment())
{
    builder.Configuration.AddInMemoryCollection(
        new Dictionary<string, string?> { ["AllowedHosts"] = "*" });
}

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    throw new InvalidOperationException(
        "CONFIGURAÇÃO OBRIGATÓRIA: Jwt:Key ausente ou com menos de 32 caracteres. " +
        "Desenvolvimento: dotnet user-secrets set \"Jwt:Key\" \"...\" (em WebApi/AppCondominium.API). " +
        "Produção: variável de ambiente Jwt__Key. " +
        "Modelo: appsettings.Example.json");
}
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "AppCondominium",
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "AppCondominium-App",
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(2)
        };
    });

builder.Services.AddAuthorization();
builder.Services.Configure<RouteOptions>(options =>
{
    options.ConstraintMap.Add("uint", typeof(UIntRouteConstraint));
    options.ConstraintMap.Add("ulong", typeof(ULongRouteConstraint));
});
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<AppCondominium.Application.Interfaces.IAuditoriaContexto, AuditoriaContexto>();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownProxies.Clear();
    options.KnownNetworks.Clear();
    foreach (var raw in builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [])
    {
        if (IPAddress.TryParse(raw, out var ip))
            options.KnownProxies.Add(ip);
    }
});
builder.Services.AddScoped<AppCondominium.API.Storage.ArquivoAplicacao>();
builder.Services.AddHostedService<PermissionCatalogSync>();
builder.Services.AddHostedService<PessoaContextoCatalogoBootstrap>();
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 10 * 1024 * 1024);

builder.Services.AddControllers(options =>
{
    options.Filters.Add(new AuthorizeFilter());
})
.AddJsonOptions(o =>
{
    o.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    o.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    o.JsonSerializerOptions.Converters.Add(new AppCondominium.API.Serialization.UtcDateTimeJsonConverter());
    o.JsonSerializerOptions.Converters.Add(new AppCondominium.API.Serialization.NullableUtcDateTimeJsonConverter());
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "AppCondominium API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Bearer",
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
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("convites-publicos", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "anon",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("recuperacao-senha-publicos", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "anon",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("conta-alterar-senha", httpContext =>
    {
        var chave = httpContext.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
            ?? httpContext.Connection.RemoteIpAddress?.ToString()
            ?? "anon";
        return RateLimitPartition.GetFixedWindowLimiter(
            chave,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0
            });
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment()
    && app.Configuration.GetValue<bool>($"{FirebaseFcmOptions.SectionName}:Enabled"))
{
    var fcmFactory = app.Services.GetRequiredService<FirebaseFcmAppFactory>();
    var fcmLogger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("FirebaseFcm");
    if (fcmFactory.TryEnsureInitialized())
        fcmLogger.LogInformation("Firebase FCM inicializado (desenvolvimento).");
    else
        fcmLogger.LogWarning(
            "Firebase FCM habilitado, mas indisponível. Configure User Secret \"FirebaseFcm:ServiceAccountJson\" " +
            "(JSON da conta de serviço do projeto Firebase AppCondominium).");
}

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
    var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Bootstrap");
    await AdminBootstrapSeeder.SeedAsync(db, hasher, config, app.Environment.IsDevelopment(), logger);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseMiddleware<ApiExceptionMiddleware>();
if ((app.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? []).Length > 0)
    app.UseForwardedHeaders();
app.UseCors();
app.UseAuthentication();
app.UseMiddleware<CondominioContextMiddleware>();
app.UseRateLimiter();
app.UseAuthorization();
app.MapControllers();

    app.Run();
