using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using AppCondominium.Infrastructure.Services.Email;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;

namespace AppCondominium.Infrastructure.Services.Chamado;

/// <summary>
/// Consultas de sincronização entrega ↔ fila de e-mail sem comparar chaves de idempotência no SQL
/// (evita Illegal mix of collations no MySQL entre tabelas com collations distintas).
/// A validação das chaves é feita em memória com <see cref="StringComparison.Ordinal"/>.
/// </summary>
internal static class ChamadoNotificacaoFilaSync
{
    internal static IQueryable<ChamadoNotificacaoEntrega> ConsultarEntregasEnfileiradas(AppDbContext db, int limite) =>
        db.ChamadoNotificacaoEntrega.IgnoreQueryFilters()
            .Where(e => e.Situacao == E.Enfileirado && e.Canal == ChamadoNotificacaoCanal.Email && e.IdEmailQueue != null)
            .OrderBy(e => e.DataCriacao)
            .Take(limite);

    internal static IQueryable<EmailQueue> ConsultarFilasPorIds(AppDbContext db, IReadOnlyCollection<long> idsFila) =>
        db.EmailQueues.AsNoTracking().Where(q => idsFila.Contains(q.Id));

    internal static bool ChavesIdempotenciaCompativeis(string? entrega, string? fila) =>
        string.Equals(entrega, fila, StringComparison.Ordinal);

    internal static bool FilaEmEstadoTerminalParaSincronizar(EmailQueue fila) =>
        fila.Status == EmailQueueStatus.Enviado
        || fila.Status == EmailQueueStatus.Cancelado
        || (fila.Status == EmailQueueStatus.Erro && fila.Tentativas >= EmailService.MaxTentativas);
}