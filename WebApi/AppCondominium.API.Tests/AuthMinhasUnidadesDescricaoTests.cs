using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public class AuthMinhasUnidadesDescricaoTests
{
    [Fact]
    public async Task Minhas_unidades_deduplica_vinculos_e_usa_rotulo_unidade()
    {
        await using var db = await SeedAsync();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var items = await QueryAsync(db, new TenantFixo(1), 20, hoje);

        Assert.Single(items);
        Assert.Equal(101u, items[0].IdUnidade);
        Assert.Equal("Torre A — Unidade 101", items[0].Descricao);
        Assert.DoesNotContain("#", items[0].Descricao);
        Assert.DoesNotContain("Apto", items[0].Descricao);
    }

    [Fact]
    public async Task Minhas_unidades_sem_bloco_usa_unidade_numero()
    {
        await using var db = await SeedAsync();
        db.Unidade.Add(new Unidade { IdUnidade = 202, IdCondominio = 1, Numero = 202 });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 9002,
            IdPessoa = 20,
            IdCondominio = 1,
            IdUnidade = 202,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0,
        });
        await db.SaveChangesAsync();

        var items = await QueryAsync(db, new TenantFixo(1), 20, PessoaVinculoAtivo.HojeUtc());
        Assert.Contains(items, i => i.IdUnidade == 202 && i.Descricao == "Unidade 202");
    }

    private static async Task<List<(uint IdUnidade, string Descricao)>> QueryAsync(
        AppDbContext db,
        ICondominioContext condominio,
        uint idPessoa,
        DateOnly hoje)
    {
        var idCondominio = condominio.RequireTenantId();
        var raw = await (
            from v in db.PessoaVinculo.IgnoreQueryFilters()
            join u in db.Unidade.IgnoreQueryFilters() on v.IdUnidade equals u.IdUnidade
            join b in db.Bloco.IgnoreQueryFilters() on u.IdBloco equals b.IdBloco into blocoJoin
            from b in blocoJoin.DefaultIfEmpty()
            where v.IdPessoa == idPessoa
                  && v.IdUnidade != null
                  && v.IdCondominio == idCondominio
                  && u.IdCondominio == idCondominio
                  && v.DataInicio != null
                  && v.DataInicio <= hoje
                  && (v.DataFim == null || v.DataFim >= hoje)
            select new
            {
                IdUnidade = u.IdUnidade!.Value,
                BlocoDescricao = b != null ? b.Descricao : null,
                u.Numero,
            }).ToListAsync();

        var map = UnidadeExibicao.MapaDescricoesExibicao(
            raw.Select(x => (x.IdUnidade, x.BlocoDescricao, x.Numero)));

        return raw
            .GroupBy(x => x.IdUnidade)
            .Select(g => (g.Key, map[g.Key]))
            .ToList();
    }

    private static async Task<AppDbContext> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Torre A" });
        db.Unidade.Add(new Unidade { IdUnidade = 101, IdCondominio = 1, IdBloco = 1, Numero = 101 });
        var inicio = new DateOnly(2024, 1, 1);
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 1,
            IdPessoa = 20,
            IdCondominio = 1,
            IdUnidade = 101,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = inicio,
            Responsavel = 0,
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 2,
            IdPessoa = 20,
            IdCondominio = 1,
            IdUnidade = 101,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = inicio,
            Responsavel = 0,
        });
        await db.SaveChangesAsync();
        return db;
    }

    private sealed class TenantFixo(uint? id = null) : ICondominioContext
    {
        public uint? IdCondominio { get; private set; } = id;
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
        public void Clear() => IdCondominio = null;
        public uint RequireTenantId() =>
            IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }
}
