using System.Security.Claims;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculo")]
[Authorize]
[PermissionResource("VEICULO")]
public sealed class VeiculoController(IVeiculoCadastroService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool? ativo = null,
        [FromQuery] uint? idUnidade = null,
        [FromQuery] string? placa = null,
        CancellationToken ct = default) =>
        Ok(await service.ListarAsync(page, pageSize, ativo, idUnidade, placa, ct));

    [HttpGet("{idVeiculo:uint}")]
    public async Task<ActionResult<VeiculoDetalheDto>> Obter(uint idVeiculo, CancellationToken ct)
    {
        var dto = await service.ObterAsync(idVeiculo, ct);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpGet("placa/{placa}")]
    public async Task<ActionResult<VeiculoDetalheDto>> PorPlaca(string placa, CancellationToken ct)
    {
        var dto = await service.PesquisarPorPlacaAsync(placa, ct);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpPost]
    [PermissionResource("VEICULO")]
    public async Task<ActionResult<VeiculoDetalheDto>> Criar([FromBody] VeiculoCreateRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            var dto = await service.CriarAsync(req, pessoa.Value, ct);
            return CreatedAtAction(nameof(Obter), new { idVeiculo = dto.IdVeiculo }, dto);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{idVeiculo:uint}")]
    public async Task<ActionResult<VeiculoDetalheDto>> Atualizar(
        uint idVeiculo, [FromBody] VeiculoUpdateRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            var dto = await service.AtualizarAsync(idVeiculo, req, pessoa.Value, ct);
            return dto is null ? NotFound() : Ok(dto);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private uint? IdPessoa()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }
}