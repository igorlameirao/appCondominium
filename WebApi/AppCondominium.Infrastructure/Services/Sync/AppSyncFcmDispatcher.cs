using AppCondominium.Application.Sync;

namespace AppCondominium.Infrastructure.Services.Sync;

public sealed class AppSyncFcmDispatcher(AppSyncFcmDispatchQueue fila) : IAppSyncFcmDispatcher
{
    public ValueTask EnfileirarBannersAtualizadosAsync(
        uint idCondominio,
        ulong revision,
        IReadOnlyCollection<uint> idPessoas,
        CancellationToken ct = default)
    {
        if (idPessoas.Count == 0)
            return ValueTask.CompletedTask;

        var item = new AppSyncFcmWorkItem(
            idCondominio,
            AppSyncEventos.BannersAtualizados,
            AppSyncModulos.Banners,
            revision,
            idPessoas.Distinct().ToList());

        return fila.EnfileirarAsync(item, ct);
    }
}