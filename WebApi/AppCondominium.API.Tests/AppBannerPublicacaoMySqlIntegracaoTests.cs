using AppCondominium.Infrastructure;
using AppCondominium.Infrastructure.Services.Banner;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Xunit;
using Xunit.Abstractions;

namespace AppCondominium.API.Tests;

[Trait("Category", "MySqlIntegration")]
public sealed class AppBannerPublicacaoMySqlIntegracaoTests(ITestOutputHelper output)
{
    [SkippableFact]
    public async Task MySql_S3_publicacao_banner_fluxo_integral()
    {
        var host = CriarHostApi();
        Skip.If(host is null, "appsettings da API ou User Secrets não encontrados.");

        using (host)
        {
            var logger = host.Services.GetRequiredService<ILoggerFactory>()
                .CreateLogger("AppBannerPublicacaoE2E");
            var exit = await AppBannerPublicacaoE2eProbe.RunAsync(host.Services, logger, CancellationToken.None);
            output.WriteLine($"E2E exit code: {exit}");
            Assert.Equal(0, exit);
        }
    }

    private static IHost? CriarHostApi()
    {
        var apiDir = ResolverDiretorioApi();
        if (apiDir is null) return null;

        var secrets = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "app-condominium-api-2026", "secrets.json");
        if (!File.Exists(Path.Combine(apiDir, "appsettings.json"))) return null;

        var builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings
        {
            ContentRootPath = apiDir,
        });
        builder.Configuration
            .AddJsonFile(Path.Combine(apiDir, "appsettings.json"), optional: false)
            .AddJsonFile(Path.Combine(apiDir, "appsettings.Development.json"), optional: true)
            .AddJsonFile(secrets, optional: true)
            .AddEnvironmentVariables();

        if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("DefaultConnection")))
            return null;

        builder.Logging.AddConsole();
        builder.Services.AddInfrastructure(builder.Configuration);
        return builder.Build();
    }

    private static string? ResolverDiretorioApi()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null)
        {
            var candidato = Path.Combine(dir.FullName, "AppCondominium.API");
            if (File.Exists(Path.Combine(candidato, "appsettings.json")))
                return candidato;
            var aninhado = Path.Combine(dir.FullName, "WebApi", "AppCondominium.API");
            if (File.Exists(Path.Combine(aninhado, "appsettings.json")))
                return aninhado;
            dir = dir.Parent;
        }

        return null;
    }
}