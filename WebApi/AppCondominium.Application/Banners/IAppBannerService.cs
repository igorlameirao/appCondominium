namespace AppCondominium.Application.Banners;

public interface IAppBannerService
{
    Task<AppBannerListarResultado> ListarAsync(uint idCondominio, AppBannerListarFiltro filtro, CancellationToken ct);
    Task<AppBannerDetalheDto?> ObterAsync(uint idCondominio, uint idBanner, CancellationToken ct);
    Task<AppBannerDetalheDto> CriarAsync(uint idCondominio, uint idPessoa, AppBannerSalvarRequest request, CancellationToken ct);
    Task<AppBannerDetalheDto> AtualizarAsync(uint idCondominio, uint idBanner, uint idPessoa, AppBannerSalvarRequest request, CancellationToken ct);
    Task<AppBannerDetalheDto> DuplicarParaEdicaoAsync(uint idCondominio, uint idBanner, CancellationToken ct);
    Task DefinirSituacaoAsync(uint idCondominio, uint idBanner, uint idPessoa, byte situacao, CancellationToken ct);
    Task ExcluirDefinitivoAsync(uint idCondominio, uint idBanner, CancellationToken ct);
    Task ReordenarAsync(uint idCondominio, uint idPessoa, IReadOnlyList<AppBannerOrdenacaoItem> itens, CancellationToken ct);
    Task MoverOrdemAsync(uint idCondominio, uint idBanner, int direcao, uint idPessoa, CancellationToken ct);
    Task<AppBannerAtivosMoradorResposta> ListarAtivosMoradorAsync(uint idCondominio, uint idPessoa, uint? codigoPapel, uint? idPerfil, CancellationToken ct);
    Task ProcessarManutencaoAsync(CancellationToken ct);
    Task DispararNotificacoesPendentesAsync(CancellationToken ct);
}