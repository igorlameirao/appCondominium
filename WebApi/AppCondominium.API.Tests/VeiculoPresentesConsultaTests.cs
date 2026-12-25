using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoPresentesConsultaTests
{
    [Fact]
    public async Task Legado_lista_todos_presentes_ordenados_por_entrada_desc()
    {
        await using var db = await SeedPresentesAsync();
        var svc = CriarServico(db);

        var lista = await svc.ListarPresentesAsync();

        Assert.Equal(3, lista.Count);
        Assert.Equal("BBB0002", lista[0].Placa);
        Assert.Equal("AAA0001", lista[1].Placa);
        Assert.Equal("CCC0003", lista[2].Placa);
    }

    [Fact]
    public async Task Consulta_paginada_respeita_pageSize_e_total()
    {
        await using var db = await SeedPresentesAsync();
        var svc = CriarServico(db);

        var p1 = await svc.ListarPresentesConsultaAsync(1, 2, VeiculoPresentesFiltro.Vazio);

        Assert.Equal(3, p1.TotalCount);
        Assert.Equal(2, p1.Items.Count);
        Assert.True(p1.HasNextPage);

        var p2 = await svc.ListarPresentesConsultaAsync(2, 2, VeiculoPresentesFiltro.Vazio);

        Assert.Single(p2.Items);
        Assert.False(p2.HasNextPage);
    }

    [Fact]
    public async Task Filtro_por_unidade_e_finalidade_no_servidor()
    {
        await using var db = await SeedPresentesAsync();
        var svc = CriarServico(db);

        var filtro = new VeiculoPresentesFiltro { IdUnidade = 101, FinalidadeEntrada = 1 };
        var page = await svc.ListarPresentesConsultaAsync(1, 20, filtro);

        var item = Assert.Single(page.Items);
        Assert.Equal("AAA0001", item.Placa);
    }

    private static VeiculoAcessoService CriarServico(AppDbContext db) =>
        new(db, new CadastroStub(), new AuditNop(), new PermNop());

    private static async Task<AppDbContext> SeedPresentesAsync()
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

        static Veiculo V(uint id, string placa, uint? uni) => new()
        {
            IdVeiculo = id,
            IdCondominio = tenant,
            Placa = placa,
            IdUnidade = uni,
            IdVeiculoModelo = 1,
            Cor = 1,
            Ativo = true,
        };

        db.Veiculo.Add(V(1, "AAA0001", 101));
        db.Veiculo.Add(V(2, "BBB0002", 102));
        db.Veiculo.Add(V(3, "CCC0003", null));

        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 10,
            IdCondominio = tenant,
            IdVeiculo = 1,
            IdUnidade = 101,
            DataHoraEntrada = new DateTime(2026, 12, 24, 8, 0, 0),
            FinalidadeEntrada = 1,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 20,
            IdCondominio = tenant,
            IdVeiculo = 2,
            IdUnidade = 102,
            DataHoraEntrada = new DateTime(2026, 12, 24, 10, 0, 0),
            FinalidadeEntrada = 3,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 30,
            IdCondominio = tenant,
            IdVeiculo = 3,
            DataHoraEntrada = new DateTime(2026, 12, 24, 6, 0, 0),
            FinalidadeEntrada = 6,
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

    private sealed class CadastroStub : IVeiculoCadastroService
    {
        public Task<PagedResult<VeiculoListaDto>> ListarAsync(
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

    private sealed class AuditNop : IAuditService
    {
        public void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null) { }

        public Task RegistrarAcaoAsync(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null,
            CancellationToken ct = default) => Task.CompletedTask;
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