namespace AppCondominium.Application.Interfaces;

public interface IAuditoriaCaptura
{
    bool Habilitada { get; }
    bool GravandoLogs { get; set; }
    bool SuprimirCaptura { get; set; }
    bool TemAcoesPendentes { get; }
    IReadOnlyList<AuditoriaAcaoPendente> AcoesPendentes { get; }
    void Enfileirar(AuditoriaAcaoPendente acao);
    void LimparAcoes();
}

public sealed record AuditoriaAcaoPendente(
    string Entidade,
    string EntidadeId,
    string Acao,
    string? Dados,
    string? Justificativa);
