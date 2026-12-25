using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public class AuthContextoTests
{
    [Fact]
    public async Task Minhas_unidades_lista_apenas_vinculos_ativos_no_tenant()
    {
        await using var db = await SeedMinhasUnidadesAsync();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var condominio = new TenantFixo(1);

        var items = await QueryMinhasUnidadesAsync(db, condominio, 20, hoje);

        Assert.Equal(2, items.Count);
        Assert.Contains(items, i => i.IdUnidade == 101);
        Assert.Contains(items, i => i.IdUnidade == 102);
        Assert.All(items, i => Assert.False(string.IsNullOrWhiteSpace(i.Descricao)));
    }

    [Fact]
    public async Task Minhas_unidades_proprietario_sem_morador_id_vinculo_nulo()
    {
        await using var db = await SeedMinhasUnidadesAsync();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        const uint pessoaProprietaria = 40;
        const uint unidade = 105;
        db.Unidade.Add(new Unidade
        {
            IdUnidade = unidade,
            IdCondominio = 1,
            IdBloco = 1,
            Numero = 505,
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 4001,
            IdPessoa = pessoaProprietaria,
            IdCondominio = 1,
            IdUnidade = unidade,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0,
        });
        await db.SaveChangesAsync();

        var items = await QueryMinhasUnidadesComVinculoAsync(
            db, new TenantFixo(1), pessoaProprietaria, hoje);

        var item = Assert.Single(items, i => i.IdUnidade == unidade);
        Assert.Null(item.IdVinculo);
    }

    [Fact]
    public async Task Minhas_unidades_proprietario_tem_pode_ver_financeiro()
    {
        await using var db = await SeedMinhasUnidadesAsync();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        const uint pessoaProprietaria = 30;
        const uint unidadeProprietaria = 104;
        var inicio = new DateOnly(2024, 1, 1);
        db.Unidade.Add(new Unidade
        {
            IdUnidade = unidadeProprietaria,
            IdCondominio = 1,
            IdBloco = 1,
            Numero = 404,
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = pessoaProprietaria,
            IdCondominio = 1,
            IdUnidade = unidadeProprietaria,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = inicio,
            Responsavel = 0,
        });
        await db.SaveChangesAsync();

        var vinculos = await db.PessoaVinculo.IgnoreQueryFilters()
            .Where(v => v.IdPessoa == pessoaProprietaria && v.IdCondominio == 1)
            .ToListAsync();

        var pode = FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidadeProprietaria,
            vinculos,
            Array.Empty<PessoaVinculo>());

        Assert.True(pode);
    }

    [Fact]
    public async Task Minhas_unidades_morador_nao_tem_pode_ver_financeiro()
    {
        await using var db = await SeedMinhasUnidadesAsync();
        const uint pessoaMorador = 20;
        const uint unidade = 101;
        var vinculos = await db.PessoaVinculo.IgnoreQueryFilters()
            .Where(v => v.IdPessoa == pessoaMorador && v.IdCondominio == 1)
            .ToListAsync();

        var pode = FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidade,
            vinculos,
            Array.Empty<PessoaVinculo>());

        Assert.False(pode);
    }

    [Fact]
    public async Task Minhas_unidades_nao_expoem_outro_condominio()
    {
        await using var db = await SeedMinhasUnidadesAsync();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var condominio = new TenantFixo(2);

        var items = await QueryMinhasUnidadesAsync(db, condominio, 20, hoje);

        Assert.Single(items);
        Assert.Equal(201u, items[0].IdUnidade);
    }

    [Fact]
    public async Task Trocar_condominio_com_perfil_nao_autorizado_falha_na_validacao_de_acesso()
    {
        await using var db = await VinculoLoginTests_SeedReuseAsync();
        var access = new TenantAccessService(db);

        Assert.False(await access.UsuarioTemPerfilAsync(11, 2, 1));
        Assert.True(await access.UsuarioTemPerfilAsync(11, 1, 2));
    }

    [Fact]
    public async Task Trocar_perfil_valida_vinculo_ativo()
    {
        await using var db = await VinculoLoginTests_SeedReuseAsync();
        var access = new TenantAccessService(db);

        Assert.True(await access.UsuarioTemPerfilAsync(11, 1, 1));
        Assert.True(await access.UsuarioTemPerfilAsync(11, 1, 2));
        Assert.False(await access.UsuarioTemPerfilAsync(11, 1, 3));
    }

    private static async Task<List<(uint IdUnidade, string Descricao)>> QueryMinhasUnidadesAsync(
        AppDbContext db,
        ICondominioContext condominio,
        uint idPessoa,
        DateOnly hoje)
    {
        var rows = await QueryMinhasUnidadesComVinculoAsync(db, condominio, idPessoa, hoje);
        return rows.Select(r => (r.IdUnidade, r.Descricao)).ToList();
    }

    private static async Task<List<(uint IdUnidade, string Descricao, uint? IdVinculo)>>
        QueryMinhasUnidadesComVinculoAsync(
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
            orderby b != null ? b.Descricao : null, u.Numero, u.IdUnidade
            select new
            {
                IdUnidade = u.IdUnidade!.Value,
                IdVinculo = v.IdVinculo!.Value,
                CodigoPapelVinculo = v.CodigoPapelVinculo!.Value,
                BlocoDescricao = b != null ? b.Descricao : null,
                u.Numero,
            }).ToListAsync();

        return raw
            .GroupBy(x => x.IdUnidade)
            .Select(g =>
            {
                var morador = g.FirstOrDefault(x =>
                    x.CodigoPapelVinculo == PapelVinculoCodigos.Morador);
                var first = g.First();
                return (
                    g.Key,
                    FormatarDescricao(first.BlocoDescricao, first.Numero),
                    morador?.IdVinculo);
            })
            .ToList();
    }

    private static string FormatarDescricao(string? bloco, uint? numero)
    {
        var partes = new List<string>(2);
        if (!string.IsNullOrWhiteSpace(bloco))
            partes.Add(bloco.Trim());
        if (numero.HasValue)
            partes.Add($"Unidade {numero}");
        return partes.Count > 0 ? string.Join(" — ", partes) : "Unidade";
    }

    private static async Task<AppDbContext> SeedMinhasUnidadesAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Alpha" });
        db.Condominio.Add(new Condominio { IdCondominio = 2, Nome = "Beta" });
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Torre A" });
        db.Bloco.Add(new Bloco { IdBloco = 2, IdCondominio = 2, Descricao = "Torre B" });
        db.Unidade.Add(new Unidade { IdUnidade = 101, IdCondominio = 1, IdBloco = 1, Numero = 101 });
        db.Unidade.Add(new Unidade { IdUnidade = 102, IdCondominio = 1, IdBloco = 1, Numero = 202 });
        db.Unidade.Add(new Unidade { IdUnidade = 201, IdCondominio = 2, IdBloco = 2, Numero = 10 });
        var inicio = new DateOnly(2024, 1, 1);

        static PessoaVinculo Vu(uint pessoa, uint condo, uint unidade, DateOnly ini, DateOnly? fim = null) => new()
        {
            IdPessoa = pessoa,
            IdCondominio = condo,
            IdUnidade = unidade,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = ini,
            DataFim = fim,
            Responsavel = 0,
        };

        db.PessoaVinculo.Add(Vu(20, 1, 101, inicio));
        db.PessoaVinculo.Add(Vu(20, 1, 102, inicio));
        db.PessoaVinculo.Add(Vu(20, 2, 201, inicio));
        db.Unidade.Add(new Unidade { IdUnidade = 103, IdCondominio = 1, IdBloco = 1, Numero = 303 });
        db.PessoaVinculo.Add(Vu(20, 1, 103, inicio, new DateOnly(2020, 1, 1)));
        await db.SaveChangesAsync();
        return db;
    }

    private static Task<AppDbContext> VinculoLoginTests_SeedReuseAsync() =>
        SeedFromVinculoLogin();

    private static async Task<AppDbContext> SeedFromVinculoLogin()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo());
        db.PerfilAcesso.Add(new PerfilAcesso { IdPerfil = 1, Descricao = "Administrador" });
        db.PerfilAcesso.Add(new PerfilAcesso { IdPerfil = 2, Descricao = "Morador" });
        db.PerfilAcesso.Add(new PerfilAcesso { IdPerfil = 3, Descricao = "Síndico" });
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Alpha", Dominio = "alpha" });
        db.Unidade.Add(new Unidade { IdUnidade = 100, IdCondominio = 1 });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 11,
            IdCondominio = 1,
            CodigoPapelVinculo = PapelVinculoCodigos.Funcionario,
            IdPerfil = 1,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0,
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 11,
            IdCondominio = 1,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            IdUnidade = 100,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0,
        });
        await db.SaveChangesAsync();
        return db;
    }

    private sealed class TenantFixo : ICondominioContext
    {
        public TenantFixo(uint? id = null) => IdCondominio = id;

        public uint? IdCondominio { get; private set; }

        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;

        public void Clear() => IdCondominio = null;

        public uint RequireTenantId() =>
            IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }
}