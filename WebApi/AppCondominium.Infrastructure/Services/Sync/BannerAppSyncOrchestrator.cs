using AppCondominium.Application.Sync;

namespace AppCondominium.Infrastructure.Services.Sync;

public sealed class BannerAppSyncOrchestrator(
    IAppSyncSignalService sinal,
    IBannerAppSyncAudienceResolver audiencia,
    IAppSyncFcmDispatcher dispatcher)
{
    public Task<HashSet<uint>> CapturarElegiveisAsync(uint idCondominio, CancellationToken ct) =>
        audiencia.ResolverPessoasElegiveisAsync(idCondominio, ct);

    /// <summary>Chamar dentro da transação, antes de SaveChanges.</summary>
    public Task<ulong> IncrementarRevisionNaTransacaoAsync(uint idCondominio, CancellationToken ct) =>
        sinal.IncrementarRevisionAsync(idCondominio, AppSyncModulos.Banners, ct);

    /// <summary>Após commit: união antes∪depois e enfileira FCM silencioso.</summary>
    public async Task NotificarPosCommitAsync(
        uint idCondominio,
        HashSet<uint> elegiveisAntes,
        CancellationToken ct)
    {
        var depois = await audiencia.ResolverPessoasElegiveisAsync(idCondominio, ct);
        elegiveisAntes.UnionWith(depois);
        if (elegiveisAntes.Count == 0)
            return;

        var revision = await sinal.ObterRevisionAsync(idCondominio, AppSyncModulos.Banners, ct);
        if (revision == 0)
            return;

        await dispatcher.EnfileirarBannersAtualizadosAsync(idCondominio, revision, elegiveisAntes, ct);
    }
}