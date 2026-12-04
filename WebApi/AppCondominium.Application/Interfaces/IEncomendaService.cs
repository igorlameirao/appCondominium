using AppCondominium.Application.Common;
using AppCondominium.Application.Encomendas;
using AppCondominium.Domain.Entities;

namespace AppCondominium.Application.Interfaces;

public interface IEncomendaService
{
    Task<GuardaEncomenda> ReceberAsync(ReceberEncomendaRequest request, uint idPessoaFuncionario, CancellationToken ct = default);
    Task<GuardaEncomenda> RetirarManualAsync(ulong idGuardaEncomenda, RetirarEncomendaManualRequest request, uint idPessoaFuncionario, CancellationToken ct = default);
    Task<RetirarEncomendaManualLoteResponse> RetirarManualLoteAsync(RetirarEncomendaManualLoteRequest request, uint idPessoaFuncionario, CancellationToken ct = default);
    Task<EncomendaAutorizacaoRetirada> CriarAutorizacaoAsync(CriarAutorizacaoRetiradaRequest request, uint idPessoaCriador, bool viaPortaria, CancellationToken ct = default);
    Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> CriarAutorizacoesPontuaisAsync(CriarAutorizacoesPontuaisRetiradaRequest request, uint idPessoaCriador, bool viaPortaria, CancellationToken ct = default);
    Task<EncomendaAutorizacaoRetirada> RevogarAutorizacaoAsync(ulong idAutorizacao, uint idPessoaAtual, CancellationToken ct = default);
    Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> ListarAutorizacoesPortariaAsync(uint? idVinculoConcedente, byte? situacao, CancellationToken ct = default);
    Task<EncomendaAutorizacaoRetirada?> ObterAutorizacaoPortariaAsync(ulong idAutorizacao, CancellationToken ct = default);
    Task<IReadOnlyList<GuardaEncomendaResumoDto>> ListarPendentesPortariaAsync(CancellationToken ct = default);
    Task<PortariaEncomendaContagensDto> ObterContagensEncomendasPortariaAsync(CancellationToken ct = default);
    Task<PagedResult<GuardaEncomendaResumoDto>> ListarEncomendasPortariaPaginadoAsync(
        int page,
        int pageSize,
        byte? situacao,
        uint? idUnidade,
        uint? idVinculoDestinatario,
        string? codigoEncomenda,
        CancellationToken ct = default);
    Task<GuardaEncomendaDetalheDto?> ObterDetalhePortariaAsync(ulong idGuardaEncomenda, bool incluirDocumentoSensivel, CancellationToken ct = default);
    Task<IReadOnlyList<GuardaEncomendaResumoDto>> ListarEncomendasMoradorAsync(uint idPessoa, byte? situacao, CancellationToken ct = default);
    Task<MoradorEncomendaContagensDto> ObterContagensEncomendasMoradorAsync(uint idPessoa, CancellationToken ct = default);
    Task<PagedResult<GuardaEncomendaResumoDto>> ListarEncomendasMoradorPaginadoAsync(
        uint idPessoa,
        byte situacao,
        int page,
        int pageSize,
        DateTime? retiradaDe,
        DateTime? retiradaAte,
        string? transportadora,
        string? codigoEncomenda,
        CancellationToken ct = default);
    Task<GuardaEncomendaDetalheDto?> ObterDetalheMoradorAsync(ulong idGuardaEncomenda, uint idPessoa, CancellationToken ct = default);
    Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> ListarAutorizacoesMoradorAsync(uint idPessoa, CancellationToken ct = default);
    Task<MoradorAutorizacaoDetalheDto?> ObterDetalheAutorizacaoMoradorAsync(ulong idAutorizacao, uint idPessoa, CancellationToken ct = default);
    Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPontualMoradorAsync(EditarAutorizacaoPontualRetiradaRequest request, uint idPessoa, CancellationToken ct = default);
    Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPermanenteMoradorAsync(ulong idAutorizacao, EditarAutorizacaoPermanenteRequest request, uint idPessoa, CancellationToken ct = default);
    Task<IReadOnlyList<EncomendaEventoDto>> ListarEventosPortariaAsync(ulong idGuardaEncomenda, CancellationToken ct = default);
    Task<IReadOnlyList<MoradorUnidadeLookupDto>> ListarMoradoresAtivosUnidadeAsync(uint idUnidade, CancellationToken ct = default);
    Task<IReadOnlyList<PessoaAutorizacaoRetiradaLookupDto>> ListarPessoasParaAutorizacaoPermanenteAsync(
        string? filter, CancellationToken ct = default);
    Task<GuardaEncomenda> AplicarBaixaRetiradaAsync(AplicarBaixaRetiradaRequest request, CancellationToken ct = default);
}