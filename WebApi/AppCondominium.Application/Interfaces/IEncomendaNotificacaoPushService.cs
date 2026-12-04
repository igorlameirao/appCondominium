namespace AppCondominium.Application.Interfaces;

/// <summary>Outbox e envio push (FCM) de notificações de encomenda ao destinatário.</summary>
public interface IEncomendaNotificacaoPushService
{
    void RegistrarPendenteEnvio(
        ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao);

    Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default);
}