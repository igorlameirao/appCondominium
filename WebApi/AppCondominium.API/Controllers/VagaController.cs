using AppCondominium.API.Authorization;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/vaga")]
[Authorize]
[PermissionResource("VAGA")]
public sealed class VagaController(IVagaService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] uint? idUnidade = null,
        [FromQuery] byte? status = null,
        [FromQuery] string? codigo = null,
        CancellationToken ct = default) =>
        Ok(await service.ListarAsync(page, pageSize, idUnidade, status, codigo, ct));

    [HttpGet("{idVaga:uint}")]
    public async Task<ActionResult<VagaDto>> Obter(uint idVaga, CancellationToken ct)
    {
        var dto = await service.ObterAsync(idVaga, ct);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpPost]
    public async Task<ActionResult<VagaDto>> Criar([FromBody] VagaCreateRequest req, CancellationToken ct)
    {
        try
        {
            var dto = await service.CriarAsync(req, ct);
            return CreatedAtAction(nameof(Obter), new { idVaga = dto.IdVaga }, dto);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{idVaga:uint}")]
    public async Task<ActionResult<VagaDto>> Atualizar(uint idVaga, [FromBody] VagaUpdateRequest req, CancellationToken ct)
    {
        try
        {
            var dto = await service.AtualizarAsync(idVaga, req, ct);
            return dto is null ? NotFound() : Ok(dto);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}