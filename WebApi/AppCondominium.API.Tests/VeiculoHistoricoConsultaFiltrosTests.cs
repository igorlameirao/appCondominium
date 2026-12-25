using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoHistoricoConsultaFiltrosTests
{
    [Fact]
    public async Task Filtro_saida_avulsa_exclui_registros_com_entrada()
    {
        await using var db = await SeedHistoricoAsync();
        var svc = CriarAcessoService(db);

        var page = await svc.ListarHistoricoAsync(
            1, 20, null, null, null, null, null,
            tipoMovimentacao: VeiculoHistoricoTipoMovimentacao.SaidaAvulsa);

        Assert.Single(page.Items);
        Assert.Null(page.Items[0].DataHoraEntrada);
        Assert.True(page.Items[0].SaidaAvulsa);
    }

    [Fact]
    public async Task Filtro_periodo_saida_exclui_movimentacao_fora_do_dia_civil()
    {
        await using var db = await SeedHistoricoAsync();
        var svc = CriarAcessoService(db);
        var (ok, _, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");
        Assert.True(ok);

        var page = await svc.ListarHistoricoAsync(1, 20, null, null, null, de, ate);

        Assert.Single(page.Items);
        Assert.Equal("AAA0001", page.Items[0].Placa);
    }

    [Fact]
    public async Task Pesquisa_por_placa_com_movimento_aberto_expoe_data_hora_entrada()
    {
        await using var db = await SeedHistoricoAsync();
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 99,
            IdCondominio = 1,
            IdVeiculo = 1,
            DataHoraEntrada = new DateTime(2026, 12, 24, 9, 30, 0),
            FinalidadeEntrada = 1,
        });
        await db.SaveChangesAsync();

        var cadastro = new VeiculoCadastroService(db, new AuditNop());
        var detalhe = await cadastro.PesquisarPorPlacaAsync("AAA0001");

        Assert.NotNull(detalhe);
        Assert.True(detalhe.Presente);
        Assert.Equal(new DateTime(2026, 12, 24, 9, 30, 0), detalhe.DataHoraEntrada);
    }

    [Fact]
    public async Task Morador_historico_repassa_filtro_placa_apos_validar_unidade()
    {
        await using var db = await SeedMoradorHistoricoAsync();
        var acesso = CriarAcessoService(db);
        var morador = new VeiculoMoradorService(db, new CadastroNop(), acesso);

        var page = await morador.ListarMovimentacoesAsync(
            40, 102, 1, 20, placa: "BBB0002",
            entradaDe: null, entradaAte: null, saidaDe: null, saidaAte: null);

        Assert.Single(page.Items);
        Assert.Equal("BBB0002", page.Items[0].Placa);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            morador.ListarMovimentacoesAsync(
                40, 101, 1, 20, placa: "AAA0001",
                entradaDe: null, entradaAte: null, saidaDe: null, saidaAte: null));
    }

    private static VeiculoAcessoService CriarAcessoService(AppDbContext db) =>
        new(db, new CadastroNop(), new AuditNop(), new PermNop());

    private static async Task<AppDbContext> SeedHistoricoAsync()
    {
        const uint tenant = 1;
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(tenant));
        db.Condominio.Add(new Condominio { IdCondominio = tenant, Nome = "T" });
        db.VeiculoTipo.Add(new VeiculoTipo { IdVeiculoTipo = 1, Nome = "Carro", Ativo = true });
        db.VeiculoFabricante.Add(new VeiculoFabricante { IdVeiculoFabricante = 1, Nome = "Fab" });
        db.VeiculoModelo.Add(new VeiculoModelo
        {
            IdVeiculoModelo = 1,
            Nome = "M",
            IdVeiculoFabricante = 1,
            IdVeiculoTipo = 1,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 1,
            IdCondominio = tenant,
            Placa = "AAA0001",
            IdVeiculoModelo = 1,
            Cor = 1,
            Ativo = true,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 2,
            IdCondominio = tenant,
            Placa = "BBB0002",
            IdVeiculoModelo = 1,
            Cor = 1,
            Ativo = true,
        });

        db.VeiculoMovimentacaoHistorico.Add(new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = 1,
            IdCondominio = tenant,
            IdVeiculo = 1,
            DataHoraEntrada = new DateTime(2026, 12, 22, 8, 0, 0),
            DataHoraSaida = new DateTime(2026, 12, 22, 18, 0, 0),
            FinalidadeEntrada = 1,
        });
        db.VeiculoMovimentacaoHistorico.Add(new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = 2,
            IdCondominio = tenant,
            IdVeiculo = 2,
            DataHoraEntrada = null,
            DataHoraSaida = new DateTime(2026, 12, 23, 0, 5, 0),
            FinalidadeEntrada = 6,
        });
        await db.SaveChangesAsync();
        return db;
    }

    private static async Task<AppDbContext> SeedMoradorHistoricoAsync()
    {
        const uint tenant = 1;
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(tenant));
        db.Condominio.Add(new Condominio { IdCondominio = tenant, Nome = "T" });
        db.VeiculoTipo.Add(new VeiculoTipo { IdVeiculoTipo = 1, Nome = "Carro", Ativo = true });
        db.VeiculoFabricante.Add(new VeiculoFabricante { IdVeiculoFabricante = 1, Nome = "Fab" });
        db.VeiculoModelo.Add(new VeiculoModelo
        {
            IdVeiculoModelo = 1,
            Nome = "M",
            IdVeiculoFabricante = 1,
            IdVeiculoTipo = 1,
        });
        db.Unidade.Add(new Unidade { IdUnidade = 101, IdCondominio = tenant, Numero = 101 });
        db.Unidade.Add(new Unidade { IdUnidade = 102, IdCondominio = tenant, Numero = 102 });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 1,
            IdCondominio = tenant,
            Placa = "AAA0001",
            IdUnidade = 101,
            IdVeiculoModelo = 1,
            Cor = 1,
            Ativo = true,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 2,
            IdCondominio = tenant,
            Placa = "BBB0002",
            IdUnidade = 102,
            IdVeiculoModelo = 1,
            Cor = 1,
            Ativo = true,
        });
        var inicio = new DateOnly(2024, 1, 1);
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 4001,
            IdPessoa = 40,
            IdCondominio = tenant,
            IdUnidade = 102,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = inicio,
            Responsavel = 0,
        });

        db.VeiculoMovimentacaoHistorico.Add(new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = 10,
            IdCondominio = tenant,
            IdVeiculo = 1,
            IdUnidade = 101,
            DataHoraEntrada = new DateTime(2026, 12, 20, 8, 0, 0),
            DataHoraSaida = new DateTime(2026, 12, 20, 18, 0, 0),
            FinalidadeEntrada = 1,
        });
        db.VeiculoMovimentacaoHistorico.Add(new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = 20,
            IdCondominio = tenant,
            IdVeiculo = 2,
            IdUnidade = 102,
            DataHoraEntrada = new DateTime(2026, 12, 21, 8, 0, 0),
            DataHoraSaida = new DateTime(2026, 12, 21, 18, 0, 0),
            FinalidadeEntrada = 1,
        });
        await db.SaveChangesAsync();
        return db;
    }

    private sealed class TenantFixo : ICondominioContext
    {
        public TenantFixo(uint id) => IdCondominio = id;

        public uint? IdCondominio { get; private set; }

        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;

        public void Clear() => IdCondominio = null;

        public uint RequireTenantId() =>
            IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }

    private sealed class AuditNop : IAuditService
    {
        public void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null) { }

        public Task RegistrarAcaoAsync(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null,
            CancellationToken ct = default) => Task.CompletedTask;
    }

    private sealed class CadastroNop : IVeiculoCadastroService
    {
        public Task<Application.Common.PagedResult<VeiculoListaDto>> ListarAsync(
            int page, int pageSize, bool? ativo, uint? idUnidade, string? placa,
            CancellationToken ct = default) => throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();
    }

    private sealed class PermNop : IPermissionResolver
    {
        public Task<bool> HasAsync(uint idPessoa, uint idCondominio, string permissionKey, string acao, CancellationToken ct = default) =>
            Task.FromResult(true);

        public Task<AppCondominium.Application.Authorization.PermissionSnapshot> SnapshotAsync(uint idPessoa, uint idCondominio,
            CancellationToken ct = default) =>
            Task.FromResult(new AppCondominium.Application.Authorization.PermissionSnapshot(true, "T", Array.Empty<string>()));

        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> MatrizPerfilAsync(uint idPerfil,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());

        public Task SaveMatrizPerfilAsync(uint idPerfil, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas,
            CancellationToken ct = default) => Task.CompletedTask;

        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> ExcecoesAsync(uint idPessoa, uint idCondominio,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());

        public Task SaveExcecoesAsync(uint idPessoa, uint idCondominio, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas,
            CancellationToken ct = default) => Task.CompletedTask;
    }
}