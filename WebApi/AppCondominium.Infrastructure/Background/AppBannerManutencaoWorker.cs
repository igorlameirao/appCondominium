using AppCondominium.Application.Banners;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Background;

public sealed class AppBannerManutencaoWorker(IServiceScopeFactory scopes, ILogger<AppBannerManutencaoWorker> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<IAppBannerService>()
                    .ProcessarManutencaoAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogError(ex, "Falha na manutenção de banners."); }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}