using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Exceptions;
using AppCondominium.Application.Veiculos;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculofabricante")]
[Authorize]
[PermissionResource("VEICULOFABRICANTE")]
public sealed class VeiculoFabricanteController(VeiculoFabricanteService service) : ControllerBase
{
    [HttpGet("situacao")]
    public Task<CadastroSituacaoDto> GetSituacao([FromQuery] string nome, CancellationToken ct) =>
        service.GetSituacaoAsync(nome, ct);

    [HttpGet("ativos")]
    public Task<IReadOnlyList<VeiculoFabricanteDto>> ListarAtivos(CancellationToken ct) =>
        service.ListarAtivosAsync(ct);

    [HttpGet("{idVeiculoFabricante:uint}")]
    public async Task<ActionResult<VeiculoFabricanteDto>> Obter(uint idVeiculoFabricante, CancellationToken ct)
    {
        var item = await service.GetByIdAsync(idVeiculoFabricante, ct);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpGet]
    public Task<PagedResult<VeiculoFabricanteDto>> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? filter = null,
        [FromQuery] bool? ativo = null,
        CancellationToken ct = default) =>
        service.GetPagedAsync(page, pageSize, filter, ativo, ct);

    [HttpPost]
    public async Task<ActionResult<VeiculoFabricanteDto>> Incluir([FromBody] VeiculoFabricanteCreateRequest req, CancellationToken ct)
    {
        try
        {
            var created = await service.CreateAsync(req, ct);
            return CreatedAtAction(nameof(Obter), new { idVeiculoFabricante = created.IdVeiculoFabricante }, created);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (RegistroConflitanteException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{idVeiculoFabricante:uint}")]
    public async Task<ActionResult<VeiculoFabricanteDto>> Alterar(
        uint idVeiculoFabricante, [FromBody] VeiculoFabricanteUpdateRequest req, CancellationToken ct)
    {
        try
        {
            var updated = await service.UpdateAsync(idVeiculoFabricante, req, ct);
            return updated == null ? NotFound() : Ok(updated);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (RegistroConflitanteException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpDelete("{idVeiculoFabricante:uint}")]
    public async Task<IActionResult> Excluir(uint idVeiculoFabricante, CancellationToken ct) =>
        await service.DeleteAsync(idVeiculoFabricante, ct) ? NoContent() : NotFound();
}