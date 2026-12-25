using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Veiculos;
using AppCondominium.Application.Veiculos;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

/// <summary>
/// Capacidade geral do condomínio é independente do modo de controle por unidade.
/// </summary>
public sealed class VeiculoRegrasLimiteCapacidadeTests
{
    [Theory]
    [InlineData(ModoControleLimiteVagasCodigo.NaoControlar)]
    [InlineData(ModoControleLimiteVagasCodigo.Alertar)]
    [InlineData(ModoControleLimiteVagasCodigo.Bloquear)]
    public async Task Entrada_sem_unidade_com_capacidade_atingida_exige_confirmacao(ModoControleLimiteVagasCodigo modo)
    {
        const uint tenant = 1;
        const uint idVeiculoEntrando = 30;

        await using var db = CriarDb(tenant);
        await SeedCapacidadeGeralAsync(db, tenant, modo, idVeiculoEntrando);

        var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == idVeiculoEntrando);
        var limite = new VeiculoRegrasLimite(db);

        var pendencia = await limite.AvaliarEntradaAsync(
            veiculo,
            finalidade: 6,
            idUnidadeMovimentacao: null,
            placaExibicao: veiculo.Placa!,
            confirmarAlertaUnidade: false,
            confirmarAlertaCapacidade: false,
            confirmarLiberacaoExcepcional: false,
            CancellationToken.None);

        Assert.NotNull(pendencia);
        Assert.Equal(VeiculoAcessoCodigos.AlertaCapacidade, pendencia!.Codigo);

        var liberado = await limite.AvaliarEntradaAsync(
            veiculo,
            finalidade: 6,
            idUnidadeMovimentacao: null,
            placaExibicao: veiculo.Placa!,
            confirmarAlertaUnidade: false,
            confirmarAlertaCapacidade: true,
            confirmarLiberacaoExcepcional: false,
            CancellationToken.None);

        Assert.Null(liberado);
    }

    [Fact]
    public async Task Alerta_unidade_inclui_capacidade_quando_ambos_limites_excedidos()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 32;

        await using var db = CriarDb(tenant);
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Teste",
            ModoControleLimiteVagas = (byte)ModoControleLimiteVagasCodigo.Alertar,
            QuantidadeVagas = 1,
        });
        db.Unidade.Add(new Unidade
        {
            IdUnidade = idUnidade,
            IdCondominio = tenant,
            Numero = 101,
            QuantidadeVagas = 1,
        });
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo" });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 50,
            IdCondominio = tenant,
            Placa = "PRE1",
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 501,
            IdCondominio = tenant,
            IdVeiculo = 50,
            IdUnidade = null,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 6,
        });
        const uint idNaUnidade = 51;
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idNaUnidade,
            IdCondominio = tenant,
            Placa = "UNI101",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 502,
            IdCondominio = tenant,
            IdVeiculo = idNaUnidade,
            IdUnidade = idUnidade,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 1,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoEntrando,
            IdCondominio = tenant,
            Placa = "ABC1D23",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == idVeiculoEntrando);
        var limite = new VeiculoRegrasLimite(db);

        var pendencia = await limite.AvaliarEntradaAsync(
            veiculo,
            finalidade: 1,
            idUnidadeMovimentacao: idUnidade,
            placaExibicao: veiculo.Placa!,
            confirmarAlertaUnidade: false,
            confirmarAlertaCapacidade: false,
            confirmarLiberacaoExcepcional: false,
            CancellationToken.None);

        Assert.NotNull(pendencia);
        Assert.Equal(VeiculoAcessoCodigos.AlertaUnidade, pendencia!.Codigo);
        Assert.NotNull(pendencia.AlertaLimiteUnidade);
        Assert.NotNull(pendencia.AlertaCapacidadeGeral);
        Assert.Equal(1, pendencia.AlertaCapacidadeGeral!.CapacidadeGeral);
        Assert.True(pendencia.AlertaCapacidadeGeral.VeiculosPresentesGeral >= 1);

        var liberado = await limite.AvaliarEntradaAsync(
            veiculo,
            finalidade: 1,
            idUnidadeMovimentacao: idUnidade,
            placaExibicao: veiculo.Placa!,
            confirmarAlertaUnidade: true,
            confirmarAlertaCapacidade: true,
            confirmarLiberacaoExcepcional: false,
            CancellationToken.None);

        Assert.Null(liberado);
    }

    [Fact]
    public async Task Unidade_com_vaga_disponivel_ignora_capacidade_geral_excedida()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 31;

        await using var db = CriarDb(tenant);
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Teste",
            ModoControleLimiteVagas = (byte)ModoControleLimiteVagasCodigo.Alertar,
            QuantidadeVagas = 1,
        });
        db.Unidade.Add(new Unidade
        {
            IdUnidade = idUnidade,
            IdCondominio = tenant,
            Numero = 101,
            QuantidadeVagas = 2,
        });
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo" });
        for (uint i = 40; i <= 41; i++)
        {
            db.Veiculo.Add(new Veiculo
            {
                IdVeiculo = i,
                IdCondominio = tenant,
                Placa = $"ABC{i}",
                IdVeiculoModelo = 1,
                Cor = 12,
                Ativo = true,
            });
            db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
            {
                IdVeiculoMovimentacao = 200 + i,
                IdCondominio = tenant,
                IdVeiculo = i,
                IdUnidade = null,
                DataHoraEntrada = DateTime.Now,
                IdPessoaEntrada = 1,
                FinalidadeEntrada = 6,
            });
        }
        const uint idVeiculoNaUnidade = 42;
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoNaUnidade,
            IdCondominio = tenant,
            Placa = "UNI0042",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 300,
            IdCondominio = tenant,
            IdVeiculo = idVeiculoNaUnidade,
            IdUnidade = idUnidade,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 1,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoEntrando,
            IdCondominio = tenant,
            Placa = "NEW0001",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == idVeiculoEntrando);
        var limite = new VeiculoRegrasLimite(db);

        var pendencia = await limite.AvaliarEntradaAsync(
            veiculo,
            finalidade: 1,
            idUnidadeMovimentacao: idUnidade,
            placaExibicao: veiculo.Placa!,
            confirmarAlertaUnidade: false,
            confirmarAlertaCapacidade: false,
            confirmarLiberacaoExcepcional: false,
            CancellationToken.None);

        Assert.Null(pendencia);
    }

    private static async Task SeedCapacidadeGeralAsync(
        AppDbContext db,
        uint tenant,
        ModoControleLimiteVagasCodigo modo,
        uint idVeiculoEntrando)
    {
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Teste",
            ModoControleLimiteVagas = (byte)modo,
            QuantidadeVagas = 1,
        });
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo" });
        for (uint i = 1; i <= 2; i++)
        {
            db.Veiculo.Add(new Veiculo
            {
                IdVeiculo = i,
                IdCondominio = tenant,
                Placa = $"PRE{i}",
                IdVeiculoModelo = 1,
                Cor = 12,
                Ativo = true,
            });
            db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
            {
                IdVeiculoMovimentacao = i,
                IdCondominio = tenant,
                IdVeiculo = i,
                IdUnidade = null,
                DataHoraEntrada = DateTime.Now,
                IdPessoaEntrada = 1,
                FinalidadeEntrada = 6,
            });
        }
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoEntrando,
            IdCondominio = tenant,
            Placa = "SEMUNI1",
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
    }

    private static AppDbContext CriarDb(uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppDbContext(options, new TenantFixoCap(tenant));
    }

    private sealed class TenantFixoCap(uint id) : Application.Interfaces.ICondominioContext
    {
        public uint? IdCondominio { get; private set; } = id;
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
        public void Clear() => IdCondominio = null;
        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }
}