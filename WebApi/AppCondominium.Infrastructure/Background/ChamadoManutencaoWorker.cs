using AppCondominium.Infrastructure.Services.Chamado;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Background;

public sealed class ChamadoManutencaoWorker(IServiceScopeFactory scopes, ILogger<ChamadoManutencaoWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<ChamadoPublicacaoLimpezaService>().LimparAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogError(ex, "Falha na manutenção de publicações de Chamados."); }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
