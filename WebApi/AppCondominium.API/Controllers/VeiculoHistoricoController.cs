using System.Security.Claims;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculohistorico")]
[Authorize]
[PermissionResource("VEICULOHISTORICO")]
public sealed class VeiculoHistoricoController(IVeiculoAcessoService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult> Listar(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] uint? idUnidade = null,
        [FromQuery] uint? idVeiculo = null,
        [FromQuery] string? placa = null,
        [FromQuery] string? saidaDe = null,
        [FromQuery] string? saidaAte = null,
        [FromQuery] string? entradaDe = null,
        [FromQuery] string? entradaAte = null,
        [FromQuery] byte? finalidadeEntrada = null,
        [FromQuery] string? tipoMovimentacao = null,
        CancellationToken ct = default)
    {
        if (!VeiculoHistoricoTipoMovimentacao.EhValorConhecido(tipoMovimentacao))
            return BadRequest(new { message = "Tipo de movimentação inválido." });

        var (okSaida, erroSaida, saidaDeNorm, saidaAteNorm) =
            VeiculoFiltroHistoricoData.TryValidarParametrosQuery(saidaDe, saidaAte);
        if (!okSaida)
            return BadRequest(new { message = erroSaida });

        var (okEntrada, erroEntrada, entradaDeNorm, entradaAteNorm) =
            VeiculoFiltroHistoricoData.TryValidarParametrosEntradaQuery(entradaDe, entradaAte);
        if (!okEntrada)
            return BadRequest(new { message = erroEntrada });

        return Ok(await service.ListarHistoricoAsync(
            page, pageSize, idUnidade, idVeiculo, placa,
            saidaDeNorm, saidaAteNorm, entradaDeNorm, entradaAteNorm,
            finalidadeEntrada, tipoMovimentacao, ct));
    }

    [HttpGet("{idVeiculoMovimentacao:ulong}")]
    public async Task<ActionResult<VeiculoHistoricoDetalheDto>> Obter(
        ulong idVeiculoMovimentacao, CancellationToken ct = default)
    {
        var detalhe = await service.ObterHistoricoDetalheAsync(idVeiculoMovimentacao, ct);
        return detalhe is null ? NotFound() : Ok(detalhe);
    }

    [HttpDelete("{idVeiculoMovimentacao:ulong}")]
    [PermissionResource("VEICULOCANCELAMENTOSAIDA")]
    public async Task<ActionResult<PresenteDto>> CancelarSaida(
        ulong idVeiculoMovimentacao, [FromBody] VeiculoCancelamentoRequest req, CancellationToken ct)
    {
        var pessoa = IdPessoa();
        if (pessoa is null) return Unauthorized();
        return Ok(await service.CancelarSaidaAsync(idVeiculoMovimentacao, req.Justificativa, pessoa.Value, ct));
    }

    private uint? IdPessoa()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }
}