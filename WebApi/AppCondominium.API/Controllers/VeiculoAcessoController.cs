using System.Security.Claims;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculoacesso")]
[Authorize]
public sealed class VeiculoAcessoController(IVeiculoAcessoService service) : ControllerBase
{
    [HttpGet("painel")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<VeiculoPainelDto>> Painel(CancellationToken ct) =>
        Ok(await service.ObterPainelAsync(ct));

    [HttpGet("presentes")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<IReadOnlyList<PresenteDto>>> Presentes(CancellationToken ct) =>
        Ok(await service.ListarPresentesAsync(ct));

    [HttpGet("presentes/consulta")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<PagedResult<PresenteDto>>> PresentesConsulta(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? placa = null,
        [FromQuery] uint? idUnidade = null,
        [FromQuery] byte? finalidadeEntrada = null,
        [FromQuery] string? entradaDe = null,
        [FromQuery] string? entradaAte = null,
        CancellationToken ct = default)
    {
        var (ok, erro, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosEntradaQuery(entradaDe, entradaAte);
        if (!ok)
            return BadRequest(new { message = erro });
        var filtro = new VeiculoPresentesFiltro
        {
            Placa = placa,
            IdUnidade = idUnidade,
            FinalidadeEntrada = finalidadeEntrada,
            EntradaDe = de,
            EntradaAte = ate,
        };
        return Ok(await service.ListarPresentesConsultaAsync(page, pageSize, filtro, ct));
    }

    [HttpGet("painel-operacional")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<VeiculoPainelOperacionalDto>> PainelOperacional(CancellationToken ct) =>
        Ok(await service.ObterPainelOperacionalAsync(ct));

    [HttpGet("pesquisa")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<VeiculoAcessoPesquisaDto>> Pesquisa([FromQuery] string placa, CancellationToken ct) =>
        Ok(await service.PesquisarAsync(placa, ct));

    [HttpPost("entrada/prechecagem")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<VeiculoAcessoPesquisaDto>> PreChecarEntrada(
        [FromBody] VeiculoEntradaRequest req, CancellationToken ct)
    {
        try
        {
            return Ok(await service.PreChecarEntradaAsync(req, ct));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("entrada")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<ActionResult<PresenteDto>> ConfirmarEntrada(
        [FromBody] VeiculoEntradaRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            return Ok(await service.ConfirmarEntradaAsync(req, pessoa.Value, ct));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("saida")]
    [PermissionResource("VEICULOACESSO")]
    public async Task<IActionResult> ConfirmarSaida([FromBody] VeiculoSaidaRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        await service.ConfirmarSaidaAsync(req, pessoa.Value, ct);
        return NoContent();
    }

    [HttpPost("saida-avulsa")]
    [PermissionResource("VEICULOSAIDAAVULSA")]
    public async Task<ActionResult<VeiculoHistoricoDto>> SaidaAvulsa(
        [FromBody] VeiculoSaidaAvulsaRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        try
        {
            return Ok(await service.SaidaAvulsaAsync(req, pessoa.Value, ct));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = VeiculoOperacaoMensagens.MapearInvalidOperation(ex) });
        }
        catch (UnauthorizedAccessException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = VeiculoOperacaoMensagens.PermissaoInsuficiente });
        }
        catch (DbUpdateException)
        {
            return BadRequest(new { message = VeiculoOperacaoMensagens.SaidaNaoRegistrada });
        }
    }

    [HttpDelete("presentes/{idVeiculoMovimentacao:ulong}")]
    [PermissionResource("VEICULOCANCELAMENTOENTRADA")]
    public async Task<IActionResult> CancelarEntrada(
        ulong idVeiculoMovimentacao, [FromBody] VeiculoCancelamentoRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        await service.CancelarEntradaAsync(idVeiculoMovimentacao, req.Justificativa, pessoa.Value, ct);
        return NoContent();
    }

    private uint? IdPessoa()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }

}