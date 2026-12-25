using AppCondominium.Domain.Enums;

namespace AppCondominium.Application.Interfaces;

/// <summary>
/// Contexto autenticado da operação. O cabeçalho Web/App é origem declarada pelo cliente, não origem comprovada.
/// </summary>
public interface IAuditoriaContexto
{
    bool TemHttpContext { get; }
    uint? IdPessoa { get; }
    uint? IdCondominio { get; }
    uint? IdPerfil { get; }
    uint? IdVinculo { get; }
    OrigemOperacaoAuditoria Origem { get; }
    string? Ip { get; }
    Task ResolverAsync(CancellationToken ct = default);
}
