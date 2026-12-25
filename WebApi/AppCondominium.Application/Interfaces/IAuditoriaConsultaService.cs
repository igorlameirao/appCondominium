using AppCondominium.Application.Common;
using AppCondominium.Application.Dtos;

namespace AppCondominium.Application.Interfaces;

public interface IAuditoriaConsultaService
{
    Task<PagedResult<AuditoriaListaItemDto>> ListarTenantAsync(AuditoriaFiltroDto filtro, CancellationToken ct = default);
    Task<AuditoriaDetalheDto?> ObterTenantAsync(ulong idAuditoria, CancellationToken ct = default);
    Task<PagedResult<AuditoriaResponsavelLookupDto>> ListarResponsaveisParaFiltroAsync(
        int page, int pageSize, string? filter, CancellationToken ct = default);
}