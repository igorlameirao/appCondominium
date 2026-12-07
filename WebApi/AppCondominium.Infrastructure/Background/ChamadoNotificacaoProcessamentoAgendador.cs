using System.Diagnostics;
using AppCondominium.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Background;

public sealed class ChamadoNotificacaoProcessamentoAgendador : IChamadoNotificacaoProcessamentoAgendador
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IEmailQueuePump _emailQueuePump;
    private readonly ILogger<ChamadoNotificacaoProcessamentoAgendador> _logger;
    private int _emExecucao;

    public ChamadoNotificacaoProcessamentoAgendador(
        IServiceScopeFactory scopeFactory,
        IEmailQueuePump emailQueuePump,
        ILogger<ChamadoNotificacaoProcessamentoAgendador> logger)
    {
        _scopeFactory = scopeFactory;
        _emailQueuePump = emailQueuePump;
        _logger = logger;
    }

    public void AgendarReprocessamento()
    {
        if (Interlocked.CompareExchange(ref _emExecucao, 1, 0) != 0)
        {
            _emailQueuePump.Pulse();
            return;
        }

        ThreadPool.UnsafeQueueUserWorkItem(_ =>
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var entregas = scope.ServiceProvider.GetRequiredService<IChamadoNotificacaoEntregaService>();
                var sw = Stopwatch.StartNew();
                var processados = entregas.ReprocessarPendentesAsync(20).GetAwaiter().GetResult();
                sw.Stop();
                _logger.LogInformation(
                    "Reprocessamento em background de notificações de Chamados: {Processados} entrega(s) em {ElapsedMs} ms.",
                    processados, sw.ElapsedMilliseconds);
                _emailQueuePump.Pulse();
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex,
                    "Falha no reprocessamento em background de notificações de Chamados; o worker tentará novamente.");
                _emailQueuePump.Pulse();
            }
            finally
            {
                Interlocked.Exchange(ref _emExecucao, 0);
            }
        }, null);
    }
}