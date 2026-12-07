using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Chamado;

/// <summary>
/// Atualiza registros legados na fila (texto simples / CorpoHtml=false) criados antes do layout transacional,
/// sem quebrar idempotência em mensagens já enviadas.
/// </summary>
internal static class ChamadoEmailFilaConteudo
{
    internal static bool EhLegado(EmailQueue fila) =>
        fila.ChaveIdempotencia?.StartsWith("CHAM|", StringComparison.Ordinal) == true
        && (!fila.CorpoHtml
            || !fila.Corpo.Contains("<!DOCTYPE html>", StringComparison.OrdinalIgnoreCase));

    internal static bool PermiteRegravarConteudo(EmailQueue fila) =>
        fila.Status is EmailQueueStatus.Pendente or EmailQueueStatus.Erro;

    internal static async Task<bool> RegravarTemplateSeLegadoAsync(
        AppDbContext db,
        EmailQueue fila,
        ChamadoNotificacaoEntrega entrega,
        string emailDestino,
        CancellationToken ct)
    {
        if (!EhLegado(fila) || !PermiteRegravarConteudo(fila)
            || entrega.IdCondominio is not uint condominio
            || entrega.IdPessoa is not uint pessoa
            || entrega.IdChamado is not ulong idChamado
            || entrega.CodigoTipo is null)
            return false;

        await PreencherFilaComTemplateAsync(db, fila, condominio, pessoa, idChamado, entrega.CodigoTipo, emailDestino, ct);
        return true;
    }

    internal static async Task PreencherFilaComTemplateAsync(
        AppDbContext db,
        EmailQueue fila,
        uint idCondominio,
        uint pessoa,
        ulong idChamado,
        string codigoTipo,
        string emailDestino,
        CancellationToken ct)
    {
        var protocolo = ChamadoProtocolo.Formatar(idChamado);
        var nomeDestinatario = await db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == pessoa)
            .Select(p => p.Nome)
            .FirstOrDefaultAsync(ct) ?? "Morador";
        var nomeCondominio = await db.Condominio.IgnoreQueryFilters().AsNoTracking()
            .Where(c => c.IdCondominio == idCondominio)
            .Select(c => c.Nome)
            .FirstOrDefaultAsync(ct) ?? "Condomínio";
        var (html, _, assunto) = ChamadoEmailTemplate.Movimentacao(
            nomeDestinatario, nomeCondominio, protocolo, codigoTipo);

        fila.Destinatario = emailDestino;
        fila.Assunto = assunto;
        fila.Corpo = html;
        fila.CorpoHtml = true;
    }
}