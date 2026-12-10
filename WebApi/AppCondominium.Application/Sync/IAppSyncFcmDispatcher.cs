namespace AppCondominium.Application.Sync;

public interface IAppSyncFcmDispatcher
{
    /// <summary>
    /// Enfileira envio FCM silencioso. Fila em memória: eventos podem perder-se se o processo cair
    /// antes do envio; a contingência no app (15 min / abertura) e o worker de manutenção recuperam estado.
    /// </summary>
    ValueTask EnfileirarBannersAtualizadosAsync(
        uint idCondominio,
        ulong revision,
        IReadOnlyCollection<uint> idPessoas,
        CancellationToken ct = default);
}