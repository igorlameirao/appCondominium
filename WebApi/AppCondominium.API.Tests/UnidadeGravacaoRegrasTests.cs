using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public class UnidadeGravacaoRegrasTests
{
    [Fact]
    public void ValidarCampos_exige_numero()
    {
        var ex = Assert.Throws<ArgumentException>(() =>
            UnidadeGravacaoRegras.ValidarCampos(new Unidade { IdBloco = 1 }));
        Assert.Equal(UnidadeGravacaoRegras.MensagemNumeroObrigatorio, ex.Message);
    }

    [Fact]
    public void Normalizar_converte_id_bloco_zero_em_nulo()
    {
        var entity = new Unidade { IdBloco = 0, Numero = 10 };
        UnidadeGravacaoRegras.Normalizar(entity);
        Assert.Null(entity.IdBloco);
    }

    [Fact]
    public async Task Add_permite_unidade_sem_bloco_mesmo_com_blocos_cadastrados()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));

        var criada = await repo.AddAsync(new Unidade { Numero = 50, IdTipoUnidade = 1 });

        Assert.Null(criada.IdBloco);
        Assert.Equal((uint)50, criada.Numero);
    }

    [Fact]
    public async Task Add_permite_mesmo_numero_com_e_sem_bloco()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));

        await repo.AddAsync(new Unidade { IdBloco = 1, Numero = 101, IdTipoUnidade = 1 });
        var semBloco = await repo.AddAsync(new Unidade { Numero = 101, IdTipoUnidade = 1 });

        Assert.Null(semBloco.IdBloco);
        Assert.Equal(2, await db.Unidade.CountAsync(u => u.Numero == 101));
    }

    [Fact]
    public async Task Add_rejeita_duplicata_no_mesmo_bloco()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));
        await repo.AddAsync(new Unidade { IdBloco = 1, Numero = 101, IdTipoUnidade = 1 });

        var ex = await Assert.ThrowsAsync<ArgumentException>(() =>
            repo.AddAsync(new Unidade { IdBloco = 1, Numero = 101, IdTipoUnidade = 1 }));
        Assert.Equal(UnidadeGravacaoRegras.MensagemDuplicataComBloco, ex.Message);
    }

    [Fact]
    public async Task Add_rejeita_duplicata_sem_bloco()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));
        await repo.AddAsync(new Unidade { Numero = 77, IdTipoUnidade = 1 });

        var ex = await Assert.ThrowsAsync<ArgumentException>(() =>
            repo.AddAsync(new Unidade { Numero = 77, IdTipoUnidade = 1 }));
        Assert.Equal(UnidadeGravacaoRegras.MensagemDuplicataSemBloco, ex.Message);
    }

    [Fact]
    public async Task Add_rejeita_bloco_de_outro_condominio()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));

        var ex = await Assert.ThrowsAsync<ArgumentException>(() =>
            repo.AddAsync(new Unidade { IdBloco = 9, Numero = 10, IdTipoUnidade = 1 }));
        Assert.Equal(UnidadeGravacaoRegras.MensagemBlocoInvalido, ex.Message);
    }

    [Fact]
    public async Task Update_rejeita_duplicata_ao_mover_numero()
    {
        await using var db = await CriarBanco();
        var repo = new UnidadeRepository(db, new TenantFixo(1));
        var a = await repo.AddAsync(new Unidade { IdBloco = 1, Numero = 101, IdTipoUnidade = 1 });
        var b = await repo.AddAsync(new Unidade { IdBloco = 1, Numero = 102, IdTipoUnidade = 1 });
        db.ChangeTracker.Clear();

        var edicao = await db.Unidade.AsNoTracking().FirstAsync(u => u.IdUnidade == b.IdUnidade);
        edicao.Numero = 101;
        var ex = await Assert.ThrowsAsync<ArgumentException>(() => repo.UpdateAsync(edicao));
        Assert.Equal(UnidadeGravacaoRegras.MensagemDuplicataComBloco, ex.Message);
        Assert.Equal((uint)101, a.Numero);
    }

    private static async Task<AppDbContext> CriarBanco()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Bloco 1" });
        db.Bloco.Add(new Bloco { IdBloco = 9, IdCondominio = 2, Descricao = "Outro" });
        db.TipoUnidade.Add(new TipoUnidade { IdTipoUnidade = 1, Descricao = "Apartamento" });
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
