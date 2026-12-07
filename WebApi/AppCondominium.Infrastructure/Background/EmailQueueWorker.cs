using System.Diagnostics;
using AppCondominium.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Background;

public sealed class EmailQueueWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IEmailQueuePump _pump;
    private readonly ILogger<EmailQueueWorker> _logger;

    public EmailQueueWorker(
        IServiceScopeFactory scopeFactory,
        IEmailQueuePump pump,
        ILogger<EmailQueueWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _pump = pump;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try { await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken); }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var ciclo = Stopwatch.StartNew();
                using var scope = _scopeFactory.CreateScope();
                var encomendaNotificacoes = scope.ServiceProvider.GetRequiredService<IEncomendaNotificacaoService>();
                var encomendaNotificacoesPush = scope.ServiceProvider.GetRequiredService<IEncomendaNotificacaoPushService>();

                var swNotif = Stopwatch.StartNew();
                var notifProcessadas = await encomendaNotificacoes.ReprocessarEnfileiramentosPendentesAsync(20, stoppingToken);
                var pushProcessados = await encomendaNotificacoesPush.ReprocessarPendentesAsync(20, stoppingToken);
                var notifMs = swNotif.ElapsedMilliseconds;

                var chamadosProcessados = 0;
                try
                {
                    using var scopeChamados = _scopeFactory.CreateScope();
                    var chamados = scopeChamados.ServiceProvider.GetRequiredService<IChamadoNotificacaoEntregaService>();
                    chamadosProcessados = await chamados.ReprocessarPendentesAsync(20, stoppingToken);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _logger.LogError(ex, "Falha ao reprocessar entregas de Chamados.");
                }

                var email = scope.ServiceProvider.GetRequiredService<IEmailService>();
                var swEmail = Stopwatch.StartNew();
                var emailsEnviados = await email.ProcessarFilaAsync(20, stoppingToken);
                var emailMs = swEmail.ElapsedMilliseconds;

                if (notifProcessadas > 0 || pushProcessados > 0 || chamadosProcessados > 0 || emailsEnviados > 0)
                {
                    _logger.LogInformation(
                        "EmailQueueWorker: encomendaNotif={EncomendaNotif} pushEncomenda={PushEncomenda} chamadosEntregas={ChamadosEntregas} emailsEnviados={EmailsEnviados}.",
                        notifProcessadas, pushProcessados, chamadosProcessados, emailsEnviados);
                }

                if (notifProcessadas > 0 || pushProcessados > 0 || chamadosProcessados > 0 || emailsEnviados > 0
                    || ciclo.ElapsedMilliseconds >= 200)
                {
                    _logger.LogDebug(
                        "EmailQueueWorker diagnóstico cicloMs={CicloMs} notifMs={NotifMs} notifCount={NotifCount} pushCount={PushCount} chamadosCount={ChamadosCount} emailMs={EmailMs} emailCount={EmailCount}",
                        ciclo.ElapsedMilliseconds, notifMs, notifProcessadas, pushProcessados, chamadosProcessados, emailMs, emailsEnviados);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falha no worker da fila de e-mails.");
            }

            try { await _pump.WaitAsync(stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
        }
    }
}