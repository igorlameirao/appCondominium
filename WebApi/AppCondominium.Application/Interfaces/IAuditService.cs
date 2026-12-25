namespace AppCondominium.Application.Interfaces;

public interface IAuditService
{
    void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null);

    Task RegistrarAcaoAsync(
        string entidade,
        string entidadeId,
        string acao,
        object? dados = null,
        string? justificativa = null,
        CancellationToken ct = default);
}
