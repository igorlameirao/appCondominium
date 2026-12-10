using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Sync;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Sync;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Background;

public sealed class AppSyncFcmDispatchHostedService(
    AppSyncFcmDispatchQueue fila,
    IServiceScopeFactory scopes,
    ILogger<AppSyncFcmDispatchHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var item in fila.LerAsync(stoppingToken))
        {
            try
            {
                await ProcessarAsync(item, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex,
                    "Falha ao despachar sync FCM {Tipo} condomínio {IdCondominio} revisão {Revision}",
                    item.CodigoTipo, item.IdCondominio, item.Revision);
            }
        }
    }

    private async Task ProcessarAsync(AppSyncFcmWorkItem item, CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var fcm = scope.ServiceProvider.GetRequiredService<IFcmMessagingClient>();
        if (!fcm.Disponivel)
            return;

        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var tokens = await db.PessoaDispositivoPush.IgnoreQueryFilters().AsNoTracking()
            .Where(d => item.IdPessoas.Contains(d.IdPessoa)
                && d.Situacao == PessoaDispositivoPushSituacao.Ativo)
            .Select(d => new { d.IdPessoaDispositivoPush, d.FcmToken })
            .ToListAsync(ct);

        if (tokens.Count == 0 && item.IdPessoas.Count > 0)
        {
            logger.LogInformation(
                "Sync FCM {Tipo} condomínio {IdCondominio} revisão {Revision}: {Pessoas} pessoa(s) elegível(eis), nenhum token FCM ativo no RDS.",
                item.CodigoTipo, item.IdCondominio, item.Revision, item.IdPessoas.Count);
            return;
        }

        foreach (var disp in tokens)
        {
            if (string.IsNullOrWhiteSpace(disp.FcmToken))
                continue;

            var result = await fcm.EnviarSyncSilenciosoAsync(new FcmAppSyncSilentRequest(
                disp.FcmToken.Trim(),
                item.CodigoTipo,
                item.IdCondominio,
                item.Modulo,
                item.Revision), ct);

            if (result.TokenInvalido && disp.IdPessoaDispositivoPush is ulong idDisp)
            {
                var tracked = await db.PessoaDispositivoPush.IgnoreQueryFilters()
                    .FirstOrDefaultAsync(d => d.IdPessoaDispositivoPush == idDisp, ct);
                if (tracked is not null)
                {
                    tracked.Situacao = PessoaDispositivoPushSituacao.Inativo;
                    await db.SaveChangesAsync(ct);
                }
            }
        }
    }
}