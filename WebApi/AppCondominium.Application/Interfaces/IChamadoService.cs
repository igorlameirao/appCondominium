using AppCondominium.Application.Chamados;
using AppCondominium.Application.Common;

namespace AppCondominium.Application.Interfaces;

public interface IChamadoService
{
    Task<PagedResult<ChamadoResumoDto>> ListarAdminAsync(ChamadoFiltroAdminDto filtro, CancellationToken ct = default);
    Task<PagedResult<ChamadoResumoDto>> ListarMeusMoradorAsync(uint idPessoa, int page, int pageSize, CancellationToken ct = default);
    Task<PagedResult<ChamadoResumoDto>> ListarPublicosMoradorAsync(uint idPessoa, uint idVinculo, int page, int pageSize, CancellationToken ct = default);
    Task<PagedResult<ChamadoResumoDto>> ListarAcompanhandoMoradorAsync(uint idPessoa, int page, int pageSize, CancellationToken ct = default);
    Task<ChamadoDetalheDto?> ObterAsync(ulong idChamado, uint idPessoa, bool adminVisualizar, CancellationToken ct = default);
    Task<ChamadoOpcoesVisibilidadeDto> ObterOpcoesVisibilidadeAsync(uint idPessoa, uint idVinculo, bool admin, CancellationToken ct = default);
    Task<PagedResult<ChamadoSolicitanteOpcaoDto>> ListarSolicitantesElegiveisAsync(int page, int pageSize, string? filter, CancellationToken ct = default);
    /// <summary>Pessoas com vínculo ativo no condomínio para filtro da listagem administrativa (por IdPessoa).</summary>
    Task<PagedResult<ChamadoNotificacaoCandidatoDto>> ListarSolicitantesParaFiltroAsync(int page, int pageSize, string? filter, CancellationToken ct = default);
    Task<ChamadoAberturaResultDto> AbrirMoradorAsync(AbrirChamadoMoradorRequest req, uint idPessoa, CancellationToken ct = default);
    Task<ChamadoAberturaResultDto> AbrirAdminAsync(AbrirChamadoAdminRequest req, uint idPessoa, CancellationToken ct = default);
    Task<ChamadoAberturaResultDto> AbrirMoradorAsync(AbrirChamadoMoradorRequest req, uint idPessoa, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task<ChamadoAberturaResultDto> AbrirAdminAsync(AbrirChamadoAdminRequest req, uint idPessoa, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task AnexarImagensAoHistoricoAsync(ulong idChamadoHistorico, uint idPessoa, bool admin, IReadOnlyList<ArquivoChamadoEntrada> arquivos, CancellationToken ct = default);
    Task<Stream?> LerAnexoAsync(ulong idChamadoAnexo, uint idPessoa, bool adminVisualizar, CancellationToken ct = default);
    Task<(string ContentType, Stream Stream)?> LerAnexoComTipoAsync(ulong idChamadoAnexo, uint idPessoa, bool adminVisualizar, CancellationToken ct = default);
    Task ConfirmarRecebimentoAsync(ulong idChamado, uint idPessoa, uint? idVinculo, CancellationToken ct = default);
    Task<ChamadoHistoricoCriadoDto> PublicarAtualizacaoAdminAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo, CancellationToken ct = default);
    Task<ChamadoHistoricoCriadoDto> ComplementoAutorAsync(ulong idChamado, string mensagem, uint idPessoa, uint idVinculo, CancellationToken ct = default);
    Task<ChamadoHistoricoCriadoDto> PublicarAtualizacaoAdminAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task<ChamadoHistoricoCriadoDto> ComplementoAutorAsync(ulong idChamado, string mensagem, uint idPessoa, uint idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task AlterarVisibilidadeAsync(ulong idChamado, byte visibilidade, uint idPessoa, uint? idVinculo, CancellationToken ct = default);
    Task FinalizarAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo, CancellationToken ct = default);
    Task FinalizarAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task CancelarMoradorAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default);
    Task CancelarAdminAsync(ulong idChamado, string justificativa, uint idPessoa, uint? idVinculo, CancellationToken ct = default);
    Task SeguirAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default);
    Task DeixarDeSeguirAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default);
    Task<ulong> SolicitarReaberturaAsync(ulong idChamado, string motivo, uint idPessoa, uint idVinculo, CancellationToken ct = default);
    Task<ulong> SolicitarReaberturaAsync(ulong idChamado, string motivo, uint idPessoa, uint idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default);
    Task AprovarReaberturaAsync(ulong idSolicitacao, uint idPessoa, CancellationToken ct = default);
    Task RejeitarReaberturaAsync(ulong idSolicitacao, string justificativa, uint idPessoa, CancellationToken ct = default);
    Task<ChamadoNotificacaoDestinatariosDto> ObterDestinatariosNotificacaoAsync(CancellationToken ct = default);
    Task SalvarDestinatariosNotificacaoAsync(ChamadoNotificacaoDestinatariosDto dto, CancellationToken ct = default);
    Task<IReadOnlyList<ChamadoNotificacaoCandidatoDto>> BuscarCandidatosDestinatarioAsync(string? termo, CancellationToken ct = default);
}