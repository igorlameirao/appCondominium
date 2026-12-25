using System.Text.Json;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;

namespace AppCondominium.Infrastructure.Services;

public sealed class AuditService : IAuditService
{
    private readonly IAuditoriaCaptura _captura;
    private readonly AppDbContext _db;

    public AuditService(IAuditoriaCaptura captura, AppDbContext db)
    {
        _captura = captura;
        _db = db;
    }

    public void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null)
    {
        if (!AuditoriaAcoes.Codigos.Contains(acao))
            throw new InvalidOperationException($"Ação de auditoria não padronizada: {acao}.");
        if (AuditoriaAcoes.ExigeJustificativa(acao) && string.IsNullOrWhiteSpace(justificativa))
            throw new InvalidOperationException("Justificativa obrigatória para cancelamento.");

        string? json = dados == null ? null : JsonSerializer.Serialize(dados);
        json = AuditoriaSensitiveData.SanitizarJson(json);
        _captura.Enfileirar(new AuditoriaAcaoPendente(entidade, entidadeId, acao, json, justificativa));
    }

    public async Task RegistrarAcaoAsync(
        string entidade,
        string entidadeId,
        string acao,
        object? dados = null,
        string? justificativa = null,
        CancellationToken ct = default)
    {
        EnfileirarAcao(entidade, entidadeId, acao, dados, justificativa);
        await _db.SaveChangesAsync(ct);
    }
}
