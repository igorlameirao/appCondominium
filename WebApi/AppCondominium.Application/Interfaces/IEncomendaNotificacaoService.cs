namespace AppCondominium.Application.Interfaces;

/// <summary>Orquestra notificações (e-mail e futuros canais) ao destinatário da encomenda.</summary>
public interface IEncomendaNotificacaoService
{
    Task NotificarRecebidaAsync(ulong idGuardaEncomenda, CancellationToken ct = default);
    Task NotificarRetiradaAsync(ulong idGuardaEncomenda, CancellationToken ct = default);

    /// <summary>Registra intenção de notificação na transação atual (sem enfileirar e-mail).</summary>
    void RegistrarPendenteEnfileiramento(
        ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao);

    /// <summary>Recupera enfileiramentos que falharam após confirmação da encomenda.</summary>
    Task<int> ReprocessarEnfileiramentosPendentesAsync(int maxItens = 20, CancellationToken ct = default);
}