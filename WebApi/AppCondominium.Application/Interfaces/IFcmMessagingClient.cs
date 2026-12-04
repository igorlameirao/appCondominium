namespace AppCondominium.Application.Interfaces;

public sealed record FcmEncomendaNotificationRequest(
    string DeviceToken,
    string CodigoTipo,
    uint IdCondominio,
    ulong IdGuardaEncomenda,
    string? CodigoEncomenda,
    string? NomeMoradorDestinatarioEncomenda = null);

public sealed record FcmSendResult(bool Aceito, string? MessageId, bool TokenInvalido, string? CodigoErro);

public interface IFcmMessagingClient
{
    bool Disponivel { get; }

    Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default);
}