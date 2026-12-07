using System.Data;
using System.Diagnostics;
using System.Globalization;
using AppCondominium.Application.Chamados;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using ChamadoEntity = AppCondominium.Domain.Entities.Chamado;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoPublicacaoService(
    AppDbContext db,
    IArquivoStorage storage,
    StorageObjectKeyBuilder chaves,
    ChamadoImagemProcessador imagens,
    IChamadoNotificacaoEntregaService notificacoes,
    IChamadoNotificacaoProcessamentoAgendador notificacoesAgendador,
    ILogger<ChamadoPublicacaoService> logger)
{
    internal sealed record Pedido(
        ulong? IdChamado, uint Pessoa, uint? Vinculo, string Tipo, string? Conteudo,
        string? Notificacao, string? Chave = null, ulong? Referencia = null, byte? VisibilidadeInicial = null);

    internal sealed record Publicacao(ulong IdChamado, ulong IdHistorico, bool Publicado);

    internal async Task<Publicacao> PublicarAsync(
        Pedido pedido,
        Func<ChamadoEntity, ChamadoHistorico, bool, CancellationToken, Task> aplicar,
        CancellationToken ct,
        IReadOnlyList<ArquivoChamadoEntrada>? arquivos = null,
        Func<CancellationToken, Task<ChamadoEntity>>? criarChamado = null,
        Action<ChamadoEntity>? conferirAbertura = null)
    {
        var chave = NormalizarChave(pedido.Chave);
        var tenant = Tenant(db);
        var swPublicacao = Stopwatch.StartNew();
        var processadas = await imagens.ProcessarAsync(arquivos ?? [], ct);
        var msImagens = swPublicacao.ElapsedMilliseconds;

        var swRascunho = Stopwatch.StartNew();
        var rascunho = await EmTransacaoAsync(db, async token =>
        {
            ChamadoEntity chamado;
            ChamadoHistorico? anterior;
            if (criarChamado is not null)
            {
                // A chave do histórico é única por chamado; serializa a criação para permitir retry da abertura.
                await BloquearCondominioAsync(db, tenant, token);
                anterior = await db.ChamadoHistorico.AsNoTracking().FirstOrDefaultAsync(h =>
                    h.TipoHistorico == ChamadoHistoricoTipos.Abertura && h.IdPessoaAtor == pedido.Pessoa
                    && h.ChavePublicacao == chave, token);
                if (anterior is not null)
                {
                    chamado = await BloquearChamadoAsync(db, anterior.IdChamado!.Value, token);
                    conferirAbertura?.Invoke(chamado);
                    if (!anterior.Publicado) await aplicar(chamado, anterior, false, token);
                    return Reutilizar(chamado, anterior, pedido);
                }

                chamado = await criarChamado(token);
            }
            else
            {
                chamado = await BloquearChamadoAsync(db, pedido.IdChamado!.Value, token);
                anterior = await db.ChamadoHistorico.AsNoTracking().SingleOrDefaultAsync(h =>
                    h.IdChamado == chamado.IdChamado && h.ChavePublicacao == chave, token);
                if (anterior is not null)
                {
                    if (!anterior.Publicado) await aplicar(chamado, anterior, false, token);
                    return Reutilizar(chamado, anterior, pedido);
                }
            }

            var historico = new ChamadoHistorico
            {
                IdChamado = chamado.IdChamado, IdCondominio = tenant, TipoHistorico = pedido.Tipo,
                IdPessoaAtor = pedido.Pessoa, IdVinculoAtor = pedido.Vinculo, Conteudo = pedido.Conteudo,
                ChavePublicacao = chave, DataHora = DateTime.UtcNow, IdChamadoHistoricoReferencia = pedido.Referencia
            };
            await aplicar(chamado, historico, false, token);
            if (criarChamado is not null)
            {
                db.Chamado.Add(chamado);
                await db.SaveChangesAsync(token);
                historico.IdChamado = chamado.IdChamado;
            }
            db.ChamadoHistorico.Add(historico);
            await db.SaveChangesAsync(token);
            return new Publicacao(chamado.IdChamado!.Value, historico.IdChamadoHistorico!.Value, false);
        }, ct);
        var msRascunho = swRascunho.ElapsedMilliseconds;

        if (rascunho.Publicado)
        {
            logger.LogDebug(
                "Publicação de chamado {IdChamado} reutilizada em {MsTotal} ms (imagens {MsImagens} ms, rascunho {MsRascunho} ms).",
                rascunho.IdChamado, swPublicacao.ElapsedMilliseconds, msImagens, msRascunho);
            return rascunho;
        }

        return await ConcluirAsync(rascunho, pedido, aplicar, processadas, ct, msImagens, msRascunho, swPublicacao);
    }

    internal async Task RetomarAsync(Publicacao rascunho, Pedido pedido,
        Func<ChamadoEntity, ChamadoHistorico, bool, CancellationToken, Task> aplicar,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, CancellationToken ct)
    {
        var processadas = await imagens.ProcessarAsync(arquivos, ct);
        await ConcluirAsync(rascunho, pedido, aplicar, processadas, ct, rejeitarPublicado: true);
    }

    private async Task<Publicacao> ConcluirAsync(Publicacao rascunho, Pedido pedido,
        Func<ChamadoEntity, ChamadoHistorico, bool, CancellationToken, Task> aplicar,
        IReadOnlyList<ChamadoImagemProcessador.Imagem> arquivos, CancellationToken ct,
        long msImagens = 0, long msRascunho = 0, Stopwatch? swTotal = null, bool rejeitarPublicado = false)
    {
        var tenant = Tenant(db);
        var enviados = new List<(string Chave, ChamadoImagemProcessador.Imagem Imagem)>(arquivos.Count);
        var swUpload = Stopwatch.StartNew();
        try
        {
            foreach (var imagem in arquivos)
            {
                var chave = chaves.ChamadoHistoricoArquivo(tenant, rascunho.IdChamado, rascunho.IdHistorico, Guid.NewGuid().ToString("N"));
                enviados.Add((chave, imagem));
                using var stream = new MemoryStream(imagem.Bytes, writable: false);
                await storage.SalvarSubstituindoAsync(chave, stream, imagem.ContentType, ct);
            }
        }
        catch
        {
            await CompensarAsync(enviados.Select(x => x.Chave));
            throw;
        }
        var msUpload = swUpload.ElapsedMilliseconds;

        // Em falha ambígua do COMMIT, não apaga objetos: a manutenção reconcilia com o banco.
        var swCommit = Stopwatch.StartNew();
        var gravou = await EmTransacaoAsync(db, async token =>
        {
            var chamado = await BloquearChamadoAsync(db, rascunho.IdChamado, token);
            var h = await db.ChamadoHistorico.SingleOrDefaultAsync(h => h.IdChamadoHistorico == rascunho.IdHistorico
                && h.IdChamado == rascunho.IdChamado, token)
                ?? throw new InvalidOperationException("Publicação não encontrada.");
            ConferirPedido(h, pedido);
            if (h.Publicado)
            {
                // Uma execução anterior deste mesmo commit pode ter concluído.
                var radicais = enviados.Select(x => x.Chave).ToArray();
                return radicais.Length > 0 && await db.ArquivoArmazenado
                    .AnyAsync(a => a.IdCondominio == tenant && radicais.Contains(a.ChaveArmazenamento!), token);
            }

            await aplicar(chamado, h, true, token);
            var agora = DateTime.UtcNow;
            var metadados = enviados.Select(x => new ArquivoArmazenado
            {
                IdCondominio = tenant, ChaveArmazenamento = x.Chave, ContentType = x.Imagem.ContentType,
                TamanhoBytes = (ulong)x.Imagem.Bytes.Length, IdPessoaInclusao = pedido.Pessoa, DataHoraInclusao = agora
            }).ToArray();
            db.ArquivoArmazenado.AddRange(metadados);
            await db.SaveChangesAsync(token);
            db.ChamadoHistoricoArquivo.AddRange(metadados.Select((a, i) => new ChamadoHistoricoArquivo
            {
                IdArquivoArmazenado = a.IdArquivoArmazenado, IdChamadoHistorico = h.IdChamadoHistorico,
                IdCondominio = tenant, Ordem = (ushort)(i + 1)
            }));

            h.Publicado = true;
            h.DataHora = agora;
            chamado.DataHoraUltimaMovimentacao = agora;
            if (pedido.Tipo == ChamadoHistoricoTipos.Abertura) chamado.DataHoraAbertura = agora;
            await db.SaveChangesAsync(token);

            if (pedido.Notificacao is not null)
                await notificacoes.RegistrarEntregasPublicacaoAsync(
                    rascunho.IdChamado, rascunho.IdHistorico, tenant, pedido.Notificacao, agora, token);
            return true;
        }, ct);
        var msCommit = swCommit.ElapsedMilliseconds;

        if (!gravou)
        {
            await CompensarAsync(enviados.Select(x => x.Chave));
            if (rejeitarPublicado) throw new InvalidOperationException("O histórico publicado não pode receber anexos.");
        }
        else if (pedido.Notificacao is not null)
        {
            notificacoesAgendador.AgendarReprocessamento();
        }

        if (gravou)
        {
            var totalMs = swTotal?.ElapsedMilliseconds ?? msImagens + msRascunho + msUpload + msCommit;
            logger.LogInformation(
                "Publicação de chamado {IdChamado} histórico {IdHistorico} tipo {Tipo} em {MsTotal} ms "
                + "(imagens {MsImagens}, rascunho {MsRascunho}, upload {MsUpload}, commit {MsCommit}, notificacao {Notificacao}).",
                rascunho.IdChamado, rascunho.IdHistorico, pedido.Tipo, totalMs, msImagens, msRascunho, msUpload, msCommit,
                pedido.Notificacao ?? "—");
        }

        return rascunho with { Publicado = true };
    }

    private async Task CompensarAsync(IEnumerable<string> radicais)
    {
        using var prazo = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        foreach (var radical in radicais)
        {
            try { await storage.ExcluirAsync(radical, prazo.Token); }
            catch (Exception ex) { logger.LogWarning(ex, "Não foi possível compensar upload de chamado."); }
        }
    }

    private static Publicacao Reutilizar(ChamadoEntity c, ChamadoHistorico h, Pedido p)
    {
        ConferirPedido(h, p);
        return new Publicacao(c.IdChamado!.Value, h.IdChamadoHistorico!.Value, h.Publicado);
    }

    private static void ConferirPedido(ChamadoHistorico h, Pedido p)
    {
        if (h.IdPessoaAtor != p.Pessoa || h.IdVinculoAtor != p.Vinculo || h.TipoHistorico != p.Tipo
            || h.Conteudo != p.Conteudo || h.IdChamadoHistoricoReferencia != p.Referencia
            || (p.VisibilidadeInicial != null && h.VisibilidadeNova != p.VisibilidadeInicial))
            throw new InvalidOperationException("A chave de publicação já foi usada em outra operação.");
    }

    private static string NormalizarChave(string? chave)
    {
        if (chave is null) return Guid.NewGuid().ToString("N", CultureInfo.InvariantCulture);
        if (chave.Length is < 1 or > 64 || chave.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not '-' and not '_'))
            throw new InvalidOperationException("Chave de publicação inválida (use até 64 letras, números, hífens ou sublinhados).");
        return chave.ToLowerInvariant();
    }

    internal static uint Tenant(AppDbContext db) => db.CurrentTenantId != 0
        ? db.CurrentTenantId : throw new UnauthorizedAccessException("Condomínio não selecionado.");

    internal static Task<T> EmTransacaoAsync<T>(AppDbContext db, Func<CancellationToken, Task<T>> acao, CancellationToken ct) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(async token =>
        {
            db.ChangeTracker.Clear();
            if (!db.Database.IsRelational())
            {
                var resultado = await acao(token);
                await db.SaveChangesAsync(token);
                return resultado;
            }
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, token);
            var valor = await acao(token);
            await db.SaveChangesAsync(token);
            await tx.CommitAsync(token);
            return valor;
        }, ct);

    internal static async Task<ChamadoEntity> BloquearChamadoAsync(AppDbContext db, ulong id, CancellationToken ct)
    {
        var tenant = Tenant(db);
        if (db.Database.IsMySql())
        {
            var rows = await db.Chamado.FromSqlInterpolated(
                $"SELECT * FROM `Chamado` WHERE `IdChamado` = {id} AND `IdCondominio` = {tenant} FOR UPDATE")
                .IgnoreQueryFilters().AsTracking().ToListAsync(ct);
            return rows.SingleOrDefault() ?? throw new KeyNotFoundException("Chamado não encontrado.");
        }
        return await db.Chamado.SingleOrDefaultAsync(c => c.IdChamado == id, ct)
            ?? throw new KeyNotFoundException("Chamado não encontrado.");
    }

    internal static async Task BloquearCondominioAsync(AppDbContext db, uint tenant, CancellationToken ct)
    {
        if (!db.Database.IsMySql()) return;
        await db.Condominio.FromSqlInterpolated($"SELECT * FROM `Condominio` WHERE `IdCondominio` = {tenant} FOR UPDATE")
            .IgnoreQueryFilters().AsNoTracking().ToListAsync(ct);
    }
}
