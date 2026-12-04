using AppCondominium.Application.Interfaces;

namespace AppCondominium.Infrastructure.Firebase;

public sealed class NoOpFcmMessagingClient : IFcmMessagingClient
{
    public bool Disponivel => false;

    public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default)
        => Task.FromResult(new FcmSendResult(false, null, false, "fcm_desabilitado"));
}