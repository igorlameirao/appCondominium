using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public class BlocoGravacaoRegrasTests
{
    [Fact]
    public void Normalizar_remove_espacos_nas_extremidades()
    {
        var entity = new Bloco { Descricao = "  Torre A  " };
        BlocoGravacaoRegras.Normalizar(entity);
        Assert.Equal("Torre A", entity.Descricao);
    }

    [Fact]
    public void DescricoesEquivalentes_ignora_trim_e_caixa()
    {
        Assert.True(BlocoGravacaoRegras.DescricoesEquivalentes(" Torre A ", "torre a"));
        Assert.False(BlocoGravacaoRegras.DescricoesEquivalentes("Torre A", "Torre B"));
    }

    [Fact]
    public async Task Add_grava_descricao_trimada()
    {
        await using var db = await CriarBanco();
        var repo = new BlocoRepository(db, new TenantFixo(1));

        var criado = await repo.AddAsync(new Bloco { Descricao = "  Torre A  " });

        Assert.Equal("Torre A", criado.Descricao);
    }

    [Fact]
    public async Task Add_rejeita_descricao_duplicada_case_e_trim()
    {
        await using var db = await CriarBanco();
        var repo = new BlocoRepository(db, new TenantFixo(1));
        await repo.AddAsync(new Bloco { Descricao = "Torre A" });

        var ex = await Assert.ThrowsAsync<ArgumentException>(() =>
            repo.AddAsync(new Bloco { Descricao = "  torre a  " }));
        Assert.Equal(BlocoGravacaoRegras.MensagemDuplicata, ex.Message);
    }

    [Fact]
    public async Task Add_permite_mesma_descricao_em_outro_condominio()
    {
        var tenant = new TenantFixo(1);
        await using var db = await CriarBanco(tenant);
        var repoCondo1 = new BlocoRepository(db, tenant);
        await repoCondo1.AddAsync(new Bloco { Descricao = "Torre A" });

        tenant.SetCondominio(2);
        var repoCondo2 = new BlocoRepository(db, tenant);
        var criado = await repoCondo2.AddAsync(new Bloco { Descricao = "Torre A" });

        Assert.Equal((uint)2, criado.IdCondominio);
        Assert.Equal(2, await db.Bloco.IgnoreQueryFilters().CountAsync(b => b.Descricao == "Torre A"));
    }

    [Fact]
    public async Task Update_rejeita_colisao_com_outro_bloco()
    {
        await using var db = await CriarBanco();
        var repo = new BlocoRepository(db, new TenantFixo(1));
        await repo.AddAsync(new Bloco { Descricao = "Torre A" });
        var b = await repo.AddAsync(new Bloco { Descricao = "Torre B" });
        db.ChangeTracker.Clear();

        var edicao = await db.Bloco.AsNoTracking().FirstAsync(x => x.IdBloco == b.IdBloco);
        edicao.Descricao = "torre a";
        var ex = await Assert.ThrowsAsync<ArgumentException>(() => repo.UpdateAsync(edicao));
        Assert.Equal(BlocoGravacaoRegras.MensagemDuplicata, ex.Message);
    }

    [Fact]
    public async Task Update_permite_manter_a_propria_descricao()
    {
        await using var db = await CriarBanco();
        var repo = new BlocoRepository(db, new TenantFixo(1));
        var bloco = await repo.AddAsync(new Bloco { Descricao = "Torre A" });
        db.ChangeTracker.Clear();

        var edicao = await db.Bloco.AsNoTracking().FirstAsync(x => x.IdBloco == bloco.IdBloco);
        edicao.Descricao = " Torre A ";
        await repo.UpdateAsync(edicao);

        var salvo = await db.Bloco.AsNoTracking().FirstAsync(x => x.IdBloco == bloco.IdBloco);
        Assert.Equal("Torre A", salvo.Descricao);
    }

    private static Task<AppDbContext> CriarBanco() => CriarBanco(new TenantFixo(1));

    private static async Task<AppDbContext> CriarBanco(TenantFixo tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, tenant);
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Alpha" });
        db.Condominio.Add(new Condominio { IdCondominio = 2, Nome = "Beta" });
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
