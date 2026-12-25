using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Exceptions;
using AppCondominium.Application.Veiculos;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculomodelo")]
[Authorize]
[PermissionResource("VEICULOMODELO")]
public sealed class VeiculoModeloController(VeiculoModeloService service) : ControllerBase
{
    [HttpGet("situacao")]
    public Task<CadastroSituacaoDto> GetSituacao([FromQuery] string nome, [FromQuery] uint idVeiculoFabricante, CancellationToken ct) =>
        service.GetSituacaoAsync(nome, idVeiculoFabricante, ct);

    [HttpGet("{idVeiculoModelo:uint}")]
    public async Task<ActionResult<VeiculoModeloDto>> Obter(uint idVeiculoModelo, CancellationToken ct)
    {
        var item = await service.GetByIdAsync(idVeiculoModelo, ct);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpGet]
    public Task<PagedResult<VeiculoModeloDto>> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? filter = null,
        [FromQuery] uint? idVeiculoFabricante = null,
        [FromQuery] uint? idVeiculoTipo = null,
        [FromQuery] bool? ativo = null,
        CancellationToken ct = default) =>
        service.GetPagedAsync(page, pageSize, filter, idVeiculoFabricante, idVeiculoTipo, ativo, ct);

    [HttpPost]
    public async Task<ActionResult<VeiculoModeloDto>> Incluir([FromBody] VeiculoModeloCreateRequest req, CancellationToken ct)
    {
        try
        {
            var created = await service.CreateAsync(req, ct);
            return CreatedAtAction(nameof(Obter), new { idVeiculoModelo = created.IdVeiculoModelo }, created);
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

    [HttpPut("{idVeiculoModelo:uint}")]
    public async Task<ActionResult<VeiculoModeloDto>> Alterar(
        uint idVeiculoModelo, [FromBody] VeiculoModeloUpdateRequest req, CancellationToken ct)
    {
        try
        {
            var updated = await service.UpdateAsync(idVeiculoModelo, req, ct);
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

    [HttpDelete("{idVeiculoModelo:uint}")]
    public async Task<IActionResult> Excluir(uint idVeiculoModelo, CancellationToken ct) =>
        await service.DeleteAsync(idVeiculoModelo, ct) ? NoContent() : NotFound();
}