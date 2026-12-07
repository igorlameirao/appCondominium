namespace AppCondominium.Application.Interfaces;

/// <summary>Dispara reprocessamento de entregas de Chamados fora do fluxo HTTP.</summary>
public interface IChamadoNotificacaoProcessamentoAgendador
{
    void AgendarReprocessamento();
}