namespace AppCondominium.Application.Interfaces;

public sealed record FcmEncomendaNotificationRequest(
    string DeviceToken,
    string CodigoTipo,
    uint IdCondominio,
    ulong IdGuardaEncomenda,
    string? CodigoEncomenda,
    string? NomeMoradorDestinatarioEncomenda = null);

public sealed record FcmChamadoNotificationRequest(
    string DeviceToken,
    string CodigoTipo,
    uint IdCondominio,
    ulong IdChamado,
    string? Protocolo,
    string? Assunto);

public sealed record FcmBannerNotificationRequest(
    string DeviceToken,
    string CodigoTipo,
    uint IdCondominio,
    uint IdBanner,
    string Titulo,
    string Mensagem);

public sealed record FcmAppSyncSilentRequest(
    string DeviceToken,
    string CodigoTipo,
    uint IdCondominio,
    string Modulo,
    ulong Revision);

public sealed record FcmSendResult(bool Aceito, string? MessageId, bool TokenInvalido, string? CodigoErro);

public interface IFcmMessagingClient
{
    bool Disponivel { get; }

    Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default);

    Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default) =>
        Task.FromResult(new FcmSendResult(false, null, false, "fcm_indisponivel"));

    Task<FcmSendResult> EnviarBannerAsync(FcmBannerNotificationRequest request, CancellationToken ct = default) =>
        Task.FromResult(new FcmSendResult(false, null, false, "fcm_indisponivel"));

    Task<FcmSendResult> EnviarSyncSilenciosoAsync(FcmAppSyncSilentRequest request, CancellationToken ct = default) =>
        Task.FromResult(new FcmSendResult(false, null, false, "fcm_indisponivel"));
}