using System.Security.Claims;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/morador/veiculos")]
[Authorize]
public sealed class VeiculoMoradorController(IVeiculoMoradorService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult> Veiculos([FromQuery] uint idUnidade, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            return Ok(await service.ListarVeiculosAsync(pessoa.Value, idUnidade, ct));
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("vagas")]
    public async Task<ActionResult> Vagas([FromQuery] uint idUnidade, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            return Ok(await service.ListarVagasAsync(pessoa.Value, idUnidade, ct));
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("movimentacoes")]
    public async Task<ActionResult> Movimentacoes(
        [FromQuery] uint idUnidade,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? placa = null,
        [FromQuery] string? entradaDe = null,
        [FromQuery] string? entradaAte = null,
        [FromQuery] string? saidaDe = null,
        [FromQuery] string? saidaAte = null,
        CancellationToken ct = default)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();

        var (okSaida, erroSaida, saidaDeNorm, saidaAteNorm) =
            VeiculoFiltroHistoricoData.TryValidarParametrosQuery(saidaDe, saidaAte);
        if (!okSaida)
            return BadRequest(new { message = erroSaida });

        var (okEntrada, erroEntrada, entradaDeNorm, entradaAteNorm) =
            VeiculoFiltroHistoricoData.TryValidarParametrosEntradaQuery(entradaDe, entradaAte);
        if (!okEntrada)
            return BadRequest(new { message = erroEntrada });

        try
        {
            return Ok(await service.ListarMovimentacoesAsync(
                pessoa.Value, idUnidade, page, pageSize, placa,
                entradaDeNorm, entradaAteNorm, saidaDeNorm, saidaAteNorm, ct));
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    private uint? IdPessoa()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }
}