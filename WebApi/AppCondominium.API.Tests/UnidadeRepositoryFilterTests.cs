using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public class UnidadeRepositoryFilterTests
{
    [Fact]
    public async Task GetPaged_aplica_filtro_em_bloco_e_numero_antes_da_paginacao()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));

        var page = await repo.GetPagedAsync(1, 10, filter: "bloco 1");

        Assert.Equal(1, page.TotalCount);
        Assert.Single(page.Items);
        Assert.Equal("Bloco 1", page.Items[0].BlocoDescricao);
        Assert.Equal((uint)101, page.Items[0].Numero);
    }

    private static async Task<AppDbContext> CriarBanco()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Bloco.AddRange(
            new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Bloco 1" },
            new Bloco { IdBloco = 4, IdCondominio = 1, Descricao = "Bloco 4" });
        db.Unidade.AddRange(
            new Unidade { IdUnidade = 1, IdCondominio = 1, IdBloco = 1, Numero = 101 },
            new Unidade { IdUnidade = 2, IdCondominio = 1, IdBloco = 4, Numero = 101 });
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