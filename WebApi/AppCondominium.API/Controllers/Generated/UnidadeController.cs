using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Repositories.Generated;

namespace AppCondominium.API.Controllers.Generated;

[ApiController]
[Route("api/unidade")]
[Authorize]
[PermissionResource("UNIDADE")]
public class UnidadeController : ControllerBase
{
    private readonly UnidadeRepository _repo;

    public UnidadeController(UnidadeRepository repo) => _repo = repo;

    [HttpGet]
    public async Task<ActionResult<PagedResult<UnidadeConsultaDto>>> GetPaged([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? filter = null, CancellationToken ct = default)
        => Ok(await _repo.GetPagedAsync(page, pageSize, filter, ct));

    [HttpGet("{idUnidade}")]
    public async Task<ActionResult<UnidadeConsultaDto>> GetById([FromRoute] uint? idUnidade, CancellationToken ct = default)
    {
        var item = await _repo.GetConsultaByIdAsync(idUnidade, ct);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<Unidade>> Create([FromBody] Unidade entity, CancellationToken ct = default)
    {
        try
        {
            var created = await _repo.AddAsync(entity, ct);
            return CreatedAtAction(nameof(GetById), new { idUnidade = created.IdUnidade }, created);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{idUnidade}")]
   public async Task<IActionResult> Update([FromRoute] uint? idUnidade, [FromBody] Unidade entity, CancellationToken ct = default)
    {
        try
        {
            await _repo.UpdateAsync(entity, ct);
            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{idUnidade}")]
    public async Task<IActionResult> Delete([FromRoute] uint? idUnidade, CancellationToken ct = default)
        => await _repo.DeleteAsync(idUnidade, ct) ? NoContent() : NotFound();
}
