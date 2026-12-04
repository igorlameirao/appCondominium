using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using AppCondominium.Infrastructure.Services;
using Xunit;

namespace AppCondominium.API.Tests;

public class NotificacaoEncomendaDelegadoTests
{
    [Fact]
    public async Task Salvar_rejeita_pessoa_de_outra_unidade()
    {
        await using var db = await CriarBaseAsync();
        var svc = new NotificacaoEncomendaDelegadoService(db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.SalvarAsync(30, 1, 100, [50], CancellationToken.None));
    }

    [Fact]
    public async Task Salvar_replace_persiste_delegado_mesma_unidade()
    {
        await using var db = await CriarBaseAsync();
        var svc = new NotificacaoEncomendaDelegadoService(db);

        await svc.SalvarAsync(30, 1, 100, [40], CancellationToken.None);
        var lista = await svc.ListarAsync(30, 1, 100, CancellationToken.None);
        Assert.Single(lista);
        Assert.Equal(40u, lista[0].IdPessoa);
        Assert.True(lista[0].AtivoNaUnidade);
    }

    private static async Task<AppDbContext> CriarBaseAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Residencial Teste" });
        db.Bloco.Add(new Bloco { IdBloco = 5, IdCondominio = 1, Descricao = "Bloco A" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, IdBloco = 5, Numero = 101 });
        db.Unidade.Add(new Unidade { IdUnidade = 20, IdCondominio = 1, IdBloco = 5, Numero = 102 });
        db.Pessoa.Add(new Pessoa { IdPessoa = 30, Nome = "Titular", CPFCNPJ = "39053344705" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 40, Nome = "Delegado OK", CPFCNPJ = "52998224725" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Outra Unidade", CPFCNPJ = "11144477735" });
        db.PapelVinculo.Add(new PapelVinculo { CodigoPapelVinculo = PapelVinculoCodigos.Morador, Descricao = "Morador", EscopoPapel = EscopoPapelVinculo.Unidade });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 100,
            IdPessoa = 30,
            IdCondominio = 1,
            IdUnidade = 10,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 110,
            IdPessoa = 40,
            IdCondominio = 1,
            IdUnidade = 10,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 120,
            IdPessoa = 50,
            IdCondominio = 1,
            IdUnidade = 20,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
        });
        await db.SaveChangesAsync();
        return db;
    }

    private sealed class TenantFixo : Application.Interfaces.ICondominioContext
    {
        public TenantFixo(uint id) => IdCondominio = id;
        public uint? IdCondominio { get; private set; }
        public void Clear() => IdCondominio = 0;
        public uint RequireTenantId() => IdCondominio ?? 0;
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
    }
}