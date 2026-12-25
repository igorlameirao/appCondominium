using AppCondominium.Application.Common;
using AppCondominium.Application.Veiculos;

namespace AppCondominium.Application.Interfaces;

public interface IVeiculoCadastroService
{
    Task<PagedResult<VeiculoListaDto>> ListarAsync(
        int page, int pageSize, bool? ativo, uint? idUnidade, string? placa, CancellationToken ct = default);

    Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default);
    Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default);
    Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default);
    Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default);
}

public interface IVagaService
{
    Task<PagedResult<VagaDto>> ListarAsync(
        int page, int pageSize, uint? idUnidade, byte? status, string? codigo, CancellationToken ct = default);

    Task<VagaDto?> ObterAsync(uint idVaga, CancellationToken ct = default);
    Task<VagaDto> CriarAsync(VagaCreateRequest req, CancellationToken ct = default);
    Task<VagaDto?> AtualizarAsync(uint id, VagaUpdateRequest req, CancellationToken ct = default);
}

public interface IVeiculoConfigService
{
    Task<VeiculoConfigDto> ObterAsync(CancellationToken ct = default);
    Task<VeiculoConfigDto> AtualizarAsync(VeiculoConfigUpdateRequest req, CancellationToken ct = default);
}

public interface IVeiculoAcessoService
{
    Task<VeiculoAcessoPesquisaDto> PesquisarAsync(string placa, CancellationToken ct = default);
    Task<VeiculoAcessoPesquisaDto> PreChecarEntradaAsync(VeiculoEntradaRequest req, CancellationToken ct = default);
    Task<PresenteDto> ConfirmarEntradaAsync(VeiculoEntradaRequest req, uint idPessoa, CancellationToken ct = default);
    Task ConfirmarSaidaAsync(VeiculoSaidaRequest req, uint idPessoa, CancellationToken ct = default);
    Task<VeiculoHistoricoDto> SaidaAvulsaAsync(VeiculoSaidaAvulsaRequest req, uint idPessoa, CancellationToken ct = default);
    Task CancelarEntradaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default);
    Task<PresenteDto> CancelarSaidaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default);
    Task<IReadOnlyList<PresenteDto>> ListarPresentesAsync(CancellationToken ct = default);
    Task<PagedResult<PresenteDto>> ListarPresentesConsultaAsync(
        int page, int pageSize, VeiculoPresentesFiltro filtro, CancellationToken ct = default);
    Task<VeiculoPainelDto> ObterPainelAsync(CancellationToken ct = default);
    Task<VeiculoPainelOperacionalDto> ObterPainelOperacionalAsync(CancellationToken ct = default);
    Task<PagedResult<VeiculoHistoricoDto>> ListarHistoricoAsync(
        int page, int pageSize, uint? idUnidade, uint? idVeiculo, string? placa,
        DateTime? saidaDe, DateTime? saidaAte,
        DateTime? entradaDe = null, DateTime? entradaAte = null,
        byte? finalidadeEntrada = null, string? tipoMovimentacao = null,
        CancellationToken ct = default);
    Task<VeiculoHistoricoDetalheDto?> ObterHistoricoDetalheAsync(ulong idVeiculoMovimentacao, CancellationToken ct = default);
}

public interface IVeiculoMoradorService
{
    Task<IReadOnlyList<VeiculoListaDto>> ListarVeiculosAsync(uint idPessoa, uint idUnidade, CancellationToken ct = default);
    Task<IReadOnlyList<VagaDto>> ListarVagasAsync(uint idPessoa, uint idUnidade, CancellationToken ct = default);
    Task<PagedResult<VeiculoHistoricoDto>> ListarMovimentacoesAsync(
        uint idPessoa, uint idUnidade, int page, int pageSize, string? placa = null,
        DateTime? entradaDe = null, DateTime? entradaAte = null,
        DateTime? saidaDe = null, DateTime? saidaAte = null,
        CancellationToken ct = default);
}

public interface IVeiculoCatalogoLookupService
{
    Task<IReadOnlyList<VeiculoTipoLookupDto>> TiposAtivosAsync(CancellationToken ct = default);
    Task<IReadOnlyList<VeiculoFabricanteDto>> FabricantesAtivosAsync(CancellationToken ct = default);
    Task<IReadOnlyList<VeiculoModeloLookupDto>> ModelosAtivosAsync(uint? idFabricante, uint? idTipo, CancellationToken ct = default);
}

public sealed class VeiculoTipoLookupDto
{
    public uint IdVeiculoTipo { get; init; }
    public string Nome { get; init; } = string.Empty;
}

public sealed class VeiculoModeloLookupDto
{
    public uint IdVeiculoModelo { get; init; }
    public string Nome { get; init; } = string.Empty;
    public uint IdVeiculoFabricante { get; init; }
    public string FabricanteNome { get; init; } = string.Empty;
    public uint IdVeiculoTipo { get; init; }
    public string TipoNome { get; init; } = string.Empty;
}