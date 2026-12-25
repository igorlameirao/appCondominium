using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoMoradorUnidadeAcessoTests
{
    [Fact]
    public async Task Proprietario_sem_papel_morador_consulta_veiculos_da_propria_unidade()
    {
        const uint tenant = 1;
        const uint pessoa = 40;
        const uint unidadeProprietario = 102;

        await using var db = await SeedAcessoVeicularAsync(tenant);
        var cadastro = new CadastroStub();
        var svc = new VeiculoMoradorService(db, cadastro, new AcessoStub());

        var lista = await svc.ListarVeiculosAsync(pessoa, unidadeProprietario);

        Assert.Empty(lista);
        Assert.Equal(unidadeProprietario, cadastro.UltimaUnidade);
    }

    [Fact]
    public async Task Morador_consulta_veiculos_da_unidade_vinculada()
    {
        const uint tenant = 1;
        const uint pessoaMorador = 20;
        const uint unidadeMorador = 101;

        await using var db = await SeedAcessoVeicularAsync(tenant);
        var cadastro = new CadastroStub();
        var svc = new VeiculoMoradorService(db, cadastro, new AcessoStub());

        await svc.ListarVeiculosAsync(pessoaMorador, unidadeMorador);

        Assert.Equal(unidadeMorador, cadastro.UltimaUnidade);
    }

    [Fact]
    public async Task Consulta_outra_unidade_sem_vinculo_rejeitada()
    {
        const uint tenant = 1;
        const uint pessoaProprietaria = 40;
        const uint unidadeAlheia = 101;

        await using var db = await SeedAcessoVeicularAsync(tenant);
        var svc = new VeiculoMoradorService(db, new CadastroStub(), new AcessoStub());

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            svc.ListarVeiculosAsync(pessoaProprietaria, unidadeAlheia));
    }

    [Fact]
    public async Task Consulta_unidade_de_outro_condominio_rejeitada()
    {
        const uint tenant = 1;
        const uint pessoaMorador = 20;
        const uint unidadeOutroCondominio = 201;

        await using var db = await SeedAcessoVeicularAsync(tenant);
        var svc = new VeiculoMoradorService(db, new CadastroStub(), new AcessoStub());

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            svc.ListarVeiculosAsync(pessoaMorador, unidadeOutroCondominio));
    }

    private static async Task<AppDbContext> SeedAcessoVeicularAsync(uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(tenant));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Alpha" });
        db.Condominio.Add(new Condominio { IdCondominio = 2, Nome = "Beta" });
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Torre A" });
        db.Bloco.Add(new Bloco { IdBloco = 2, IdCondominio = 2, Descricao = "Torre B" });
        db.Unidade.Add(new Unidade { IdUnidade = 101, IdCondominio = 1, IdBloco = 1, Numero = 101 });
        db.Unidade.Add(new Unidade { IdUnidade = 102, IdCondominio = 1, IdBloco = 1, Numero = 102 });
        db.Unidade.Add(new Unidade { IdUnidade = 201, IdCondominio = 2, IdBloco = 2, Numero = 10 });

        var inicio = new DateOnly(2024, 1, 1);
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 2001,
            IdPessoa = 20,
            IdCondominio = 1,
            IdUnidade = 101,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = inicio,
            Responsavel = 0,
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 4001,
            IdPessoa = 40,
            IdCondominio = 1,
            IdUnidade = 102,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
            DataInicio = inicio,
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

    private sealed class CadastroStub : IVeiculoCadastroService
    {
        public uint? UltimaUnidade { get; private set; }

        public Task<PagedResult<VeiculoListaDto>> ListarAsync(
            int page, int pageSize, bool? ativo, uint? idUnidade, string? placa,
            CancellationToken ct = default)
        {
            UltimaUnidade = idUnidade;
            return Task.FromResult(new PagedResult<VeiculoListaDto>
            {
                Items = Array.Empty<VeiculoListaDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize,
            });
        }

        public Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();
    }

    private sealed class AcessoStub : IVeiculoAcessoService
    {
        public Task<VeiculoAcessoPesquisaDto> PesquisarAsync(string placa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoAcessoPesquisaDto> PreChecarEntradaAsync(VeiculoEntradaRequest req, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<PresenteDto> ConfirmarEntradaAsync(VeiculoEntradaRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task ConfirmarSaidaAsync(VeiculoSaidaRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoHistoricoDto> SaidaAvulsaAsync(VeiculoSaidaAvulsaRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task CancelarEntradaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<PresenteDto> CancelarSaidaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<IReadOnlyList<PresenteDto>> ListarPresentesAsync(CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<PagedResult<PresenteDto>> ListarPresentesConsultaAsync(
            int page, int pageSize, VeiculoPresentesFiltro filtro, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoPainelDto> ObterPainelAsync(CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoPainelOperacionalDto> ObterPainelOperacionalAsync(CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<PagedResult<VeiculoHistoricoDto>> ListarHistoricoAsync(
            int page, int pageSize, uint? idUnidade, uint? idVeiculo, string? placa,
            DateTime? saidaDe, DateTime? saidaAte,
            DateTime? entradaDe = null, DateTime? entradaAte = null,
            byte? finalidadeEntrada = null, string? tipoMovimentacao = null,
            CancellationToken ct = default) =>
            Task.FromResult(new PagedResult<VeiculoHistoricoDto>
            {
                Items = Array.Empty<VeiculoHistoricoDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize,
            });

        public Task<VeiculoHistoricoDetalheDto?> ObterHistoricoDetalheAsync(ulong idVeiculoMovimentacao, CancellationToken ct = default) =>
            throw new NotImplementedException();
    }
}