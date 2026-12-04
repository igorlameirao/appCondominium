using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public sealed record VinculoMoradorTitularContext(
    uint IdVinculo,
    uint IdPessoaTitular,
    uint IdCondominio,
    uint IdUnidade);

public static class NotificacaoEncomendaDelegadoElegibilidade
{
    public static async Task<VinculoMoradorTitularContext?> ObterVinculoTitularDoMoradorAsync(
        AppDbContext db,
        uint idCondominio,
        uint idPessoaAtual,
        uint idVinculoTitular,
        CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var vinculo = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(v => v.IdVinculo == idVinculoTitular, ct);
        if (vinculo is null
            || vinculo.IdCondominio != idCondominio
            || vinculo.IdPessoa != idPessoaAtual
            || vinculo.CodigoPapelVinculo != PapelVinculoCodigos.Morador
            || vinculo.IdUnidade is not uint idUnidade
            || !PessoaVinculoAtivo.EstaAtivo(vinculo.DataInicio, vinculo.DataFim, hoje))
            return null;

        return new VinculoMoradorTitularContext(idVinculoTitular, idPessoaAtual, idCondominio, idUnidade);
    }

    public static async Task<bool> MoradorAtivoNaUnidadeAsync(
        AppDbContext db,
        uint idCondominio,
        uint idUnidade,
        uint idPessoa,
        CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        return await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .AnyAsync(v => v.IdPessoa == idPessoa
                && v.IdCondominio == idCondominio
                && v.IdUnidade == idUnidade
                && v.CodigoPapelVinculo == PapelVinculoCodigos.Morador
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje), ct);
    }

    public static async Task<bool> ElegivelComoDelegadoAsync(
        AppDbContext db,
        VinculoMoradorTitularContext titular,
        uint idPessoaDelegada,
        CancellationToken ct)
    {
        if (idPessoaDelegada == titular.IdPessoaTitular)
            return false;

        return await MoradorAtivoNaUnidadeAsync(
            db, titular.IdCondominio, titular.IdUnidade, idPessoaDelegada, ct);
    }

    public static async Task<IReadOnlyList<uint>> ResolverPessoasParaNotificacaoAsync(
        AppDbContext db,
        uint idCondominio,
        uint idVinculoDestinatario,
        uint? idUnidadeEncomenda,
        CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var vinculo = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(v => v.IdVinculo == idVinculoDestinatario, ct);
        if (vinculo is null
            || vinculo.IdCondominio != idCondominio
            || vinculo.IdPessoa is not uint idTitular
            || vinculo.IdUnidade is not uint idUnidade)
            return [];

        if (idUnidadeEncomenda is uint unidadeEnc && unidadeEnc != idUnidade)
            return [];

        if (!PessoaVinculoAtivo.EstaAtivo(vinculo.DataInicio, vinculo.DataFim, hoje))
            return [];

        var conjunto = new HashSet<uint> { idTitular };

        var delegados = await db.PessoaNotificacaoEncomendaDelegado.IgnoreQueryFilters().AsNoTracking()
            .Where(d => d.IdCondominio == idCondominio && d.IdVinculoTitular == idVinculoDestinatario)
            .Select(d => d.IdPessoaDelegada)
            .ToListAsync(ct);

        foreach (var idDelegado in delegados)
        {
            if (await MoradorAtivoNaUnidadeAsync(db, idCondominio, idUnidade, idDelegado, ct))
                conjunto.Add(idDelegado);
        }

        return conjunto.OrderBy(x => x).ToList();
    }

    public static async Task<bool> PermiteDetalheComoDelegadoAsync(
        AppDbContext db,
        uint idCondominio,
        uint idPessoa,
        uint idVinculoDestinatario,
        uint? idUnidadeEncomenda,
        CancellationToken ct)
    {
        var existeDelegacao = await db.PessoaNotificacaoEncomendaDelegado.IgnoreQueryFilters().AsNoTracking()
            .AnyAsync(d => d.IdCondominio == idCondominio
                && d.IdVinculoTitular == idVinculoDestinatario
                && d.IdPessoaDelegada == idPessoa, ct);
        if (!existeDelegacao)
            return false;

        var hoje = PessoaVinculoAtivo.HojeUtc();
        var vinculoTitular = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(v => v.IdVinculo == idVinculoDestinatario, ct);
        if (vinculoTitular?.IdUnidade is not uint idUnidade)
            return false;

        if (idUnidadeEncomenda is uint unidadeEnc && unidadeEnc != idUnidade)
            return false;

        if (!PessoaVinculoAtivo.EstaAtivo(vinculoTitular.DataInicio, vinculoTitular.DataFim, hoje))
            return false;

        return await MoradorAtivoNaUnidadeAsync(db, idCondominio, idUnidade, idPessoa, ct);
    }
}