using AppCondominium.API.Authorization;
using AppCondominium.Application.Dtos;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/auditoria")]
[Authorize]
public sealed class AuditoriaController : ControllerBase
{
    private readonly IAuditoriaConsultaService _consulta;

    public AuditoriaController(IAuditoriaConsultaService consulta) => _consulta = consulta;

    [HttpGet]
    [PermissionResource("AUDITORIALOG")]
    public async Task<IActionResult> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] DateTime? dataInicio = null,
        [FromQuery] DateTime? dataFim = null,
        [FromQuery] string? entidade = null,
        [FromQuery] string? entidadeId = null,
        [FromQuery] TipoOperacaoAuditoria? tipoOperacao = null,
        [FromQuery] string? acao = null,
        [FromQuery] uint? idPessoaAtor = null,
        [FromQuery] OrigemOperacaoAuditoria? origem = null,
        [FromQuery] string? modulo = null,
        CancellationToken ct = default)
    {
        var result = await _consulta.ListarTenantAsync(new AuditoriaFiltroDto
        {
            Page = page,
            PageSize = pageSize,
            DataInicio = dataInicio,
            DataFim = dataFim,
            Entidade = entidade,
            EntidadeId = entidadeId,
            TipoOperacao = tipoOperacao,
            Acao = acao,
            IdPessoaAtor = idPessoaAtor,
            Origem = origem,
            Modulo = modulo
        }, ct);
        return Ok(result);
    }

    [HttpGet("responsaveis")]
    [PermissionResource("AUDITORIALOG")]
    public async Task<IActionResult> ListarResponsaveis(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        [FromQuery] string? filter = null,
        CancellationToken ct = default)
    {
        var result = await _consulta.ListarResponsaveisParaFiltroAsync(page, pageSize, filter, ct);
        return Ok(result);
    }

    [HttpGet("{idAuditoria:long}")]
    [PermissionResource("AUDITORIALOG")]
    public async Task<IActionResult> Obter(ulong idAuditoria, CancellationToken ct)
    {
        var item = await _consulta.ObterTenantAsync(idAuditoria, ct);
        return item == null ? NotFound() : Ok(item);
    }
}