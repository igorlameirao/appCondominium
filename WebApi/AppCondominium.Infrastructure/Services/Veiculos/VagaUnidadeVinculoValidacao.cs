using AppCondominium.Application.Common;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

internal static class VagaUnidadeVinculoValidacao
{
    public static async Task GarantirVinculoPermitidoAsync(
        AppDbContext db,
        uint idUnidade,
        uint? idVagaExcluirDaContagem,
        CancellationToken ct)
    {
        var unidade = await CarregarUnidadeParaValidacaoAsync(db, idUnidade, ct);
        var rotulo = await RotuloUnidadeAsync(db, unidade, idUnidade, ct);
        var vinculadas = await ContarVagasVinculadasAsync(db, idUnidade, idVagaExcluirDaContagem, ct);
        VagaUnidadeVinculoRegras.GarantirVinculoPermitido(unidade.QuantidadeVagas, vinculadas, rotulo);
    }

    public static async Task GarantirQuantidadeUnidadeAsync(
        AppDbContext db,
        uint idUnidade,
        int? novaQuantidade,
        CancellationToken ct)
    {
        await CarregarUnidadeParaValidacaoAsync(db, idUnidade, ct);
        var vinculadas = await ContarVagasVinculadasAsync(db, idUnidade, idVagaExcluirDaContagem: null, ct);
        VagaUnidadeVinculoRegras.GarantirQuantidadeNaoAbaixoVinculadas(novaQuantidade, vinculadas);
    }

    private static Task<int> ContarVagasVinculadasAsync(
        AppDbContext db,
        uint idUnidade,
        uint? idVagaExcluirDaContagem,
        CancellationToken ct)
    {
        var q = db.Vaga.Where(v => v.IdUnidade == idUnidade);
        if (idVagaExcluirDaContagem is uint excluir)
            q = q.Where(v => v.IdVaga != excluir);
        return q.CountAsync(ct);
    }

    private static async Task<Unidade> CarregarUnidadeParaValidacaoAsync(
        AppDbContext db,
        uint idUnidade,
        CancellationToken ct)
    {
        if (db.Database.IsRelational())
        {
            var tenant = db.CurrentTenantId;
            var bloqueadas = await db.Unidade
                .FromSqlInterpolated(
                    $"SELECT * FROM `Unidade` WHERE `IdUnidade` = {idUnidade} AND `IdCondominio` = {tenant} FOR UPDATE")
                .AsNoTracking()
                .ToListAsync(ct);
            var unidade = bloqueadas.FirstOrDefault();
            if (unidade == null)
                throw new ArgumentException("Unidade inválida.");
            return unidade;
        }

        var local = await db.Unidade.AsNoTracking().FirstOrDefaultAsync(u => u.IdUnidade == idUnidade, ct);
        if (local == null)
            throw new ArgumentException("Unidade inválida.");
        return local;
    }

    private static async Task<string> RotuloUnidadeAsync(AppDbContext db, Unidade unidade, uint idUnidade, CancellationToken ct)
    {
        string? bloco = null;
        if (unidade.IdBloco is uint idBloco)
        {
            bloco = await db.Bloco.AsNoTracking()
                .Where(b => b.IdBloco == idBloco)
                .Select(b => b.Descricao)
                .FirstOrDefaultAsync(ct);
        }

        var id = unidade.IdUnidade ?? idUnidade;
        return UnidadeExibicao.FormatarDescricaoExibicao(bloco, unidade.Numero, id)
               ?? id.ToString();
    }
}