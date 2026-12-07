using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Chamados;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoPublicacaoLimpezaService(
    AppDbContext db, ICondominioContext tenant, IObjectStorage objetos,
    IArquivoStorage arquivos, StorageObjectKeyBuilder chaves, ILogger<ChamadoPublicacaoLimpezaService> logger)
{
    public async Task<int> LimparAsync(CancellationToken ct = default)
    {
        var limite = DateTime.UtcNow.AddHours(-24);
        var rascunhos = await db.ChamadoHistorico.IgnoreQueryFilters().AsNoTracking()
            .Where(h => !h.Publicado && h.DataHora < limite)
            .OrderBy(h => h.DataHora).ThenBy(h => h.IdChamadoHistorico).Take(100).ToListAsync(ct);
        var anterior = tenant.IdCondominio;
        var removidos = 0;
        try
        {
            foreach (var item in rascunhos)
            {
                if (item.IdCondominio is not uint condominio || item.IdChamado is not ulong id) continue;
                tenant.SetCondominio(condominio);
                try
                {
                    if (await ChamadoPublicacaoService.EmTransacaoAsync(db, async token =>
                    {
                        var chamado = await ChamadoPublicacaoService.BloquearChamadoAsync(db, id, token);
                        var h = await db.ChamadoHistorico.SingleOrDefaultAsync(h => h.IdChamadoHistorico == item.IdChamadoHistorico
                            && !h.Publicado && h.DataHora < limite, token);
                        if (h is null) return false;
                        if (await db.ChamadoHistoricoArquivo.AnyAsync(a => a.IdChamadoHistorico == h.IdChamadoHistorico, token))
                            return false; // Um vínculo inesperado exige reconciliação, não exclusão às cegas.

                        db.ChamadoHistorico.Remove(h);
                        await db.SaveChangesAsync(token);
                        if (h.TipoHistorico == ChamadoHistoricoTipos.Abertura
                            && !await db.ChamadoHistorico.AnyAsync(x => x.IdChamado == id, token))
                            db.Chamado.Remove(chamado);
                        return true;
                    }, ct)) removidos++;
                }
                catch (KeyNotFoundException) { /* Já removido por outra instância. */ }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    logger.LogWarning(ex, "Não foi possível expirar o rascunho {IdHistorico}.", item.IdChamadoHistorico);
                }
            }
        }
        finally
        {
            if (anterior is uint original) tenant.SetCondominio(original);
            else tenant.Clear();
        }

        await LimparObjetosOrfaosAsync(ct);
        return removidos;
    }

    private async Task LimparObjetosOrfaosAsync(CancellationToken ct)
    {
        var prefixo = chaves.ChamadoHistoricoArquivoPrefixo();
        var objetosChamado = (await objetos.ListKeysAsync(prefixo, ct))
            .Where(chave => chave.StartsWith(prefixo, StringComparison.Ordinal))
            .Select(chave => Parse(chave, prefixo.Length)).OfType<ObjetoChamado>().Distinct().ToArray();

        foreach (var lote in objetosChamado.Chunk(100))
        {
            var ids = lote.Select(o => o.Historico).Distinct().ToArray();
            var historicos = await db.ChamadoHistorico.IgnoreQueryFilters().AsNoTracking()
                .Where(h => h.IdChamadoHistorico != null && ids.Contains(h.IdChamadoHistorico.Value))
                .Select(h => new { h.IdChamadoHistorico, h.IdCondominio, h.IdChamado, h.Publicado })
                .ToDictionaryAsync(h => h.IdChamadoHistorico!.Value, ct);
            // Um rascunho existente ainda pode publicar. Metadados de históricos publicados são imutáveis.
            var candidatos = lote.Where(o => !historicos.TryGetValue(o.Historico, out var h)
                || (h.Publicado && h.IdCondominio == o.Condominio && h.IdChamado == o.Chamado)).ToArray();
            if (candidatos.Length == 0) continue;
            var radicais = candidatos.Select(o => o.Radical).ToArray();
            var referenciados = (await db.ArquivoArmazenado.IgnoreQueryFilters().AsNoTracking()
                .Where(a => a.ChaveArmazenamento != null && radicais.Contains(a.ChaveArmazenamento))
                .Select(a => a.ChaveArmazenamento!).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);

            foreach (var candidato in candidatos.Where(o => !referenciados.Contains(o.Radical)))
            {
                try { await arquivos.ExcluirAsync(candidato.Radical, ct); }
                catch (Exception ex) when (ex is not OperationCanceledException)
                { logger.LogWarning(ex, "Não foi possível remover objeto órfão do histórico {IdHistorico}.", candidato.Historico); }
            }
        }
    }

    private static ObjetoChamado? Parse(string chave, int inicio)
    {
        var partes = chave[inicio..].Split('/');
        if (partes.Length != 5 || partes[2] != "historico" || !uint.TryParse(partes[0], out var condominio)
            || !ulong.TryParse(partes[1], out var chamado) || !ulong.TryParse(partes[3], out var historico))
            return null;
        var ponto = partes[4].LastIndexOf('.');
        if (ponto <= 0 || !Guid.TryParseExact(partes[4][..ponto], "N", out _)) return null;
        return new(condominio, chamado, historico, chave[..chave.LastIndexOf('.')]);
    }

    private sealed record ObjetoChamado(uint Condominio, ulong Chamado, ulong Historico, string Radical);
}
