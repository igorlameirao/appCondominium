using System.Security.Claims;
using AppCondominium.Application.Common;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/morador/encomendas")]
[Authorize]
public class EncomendaMoradorController : ControllerBase
{
    private readonly IEncomendaService _encomendas;
    private readonly IEncomendaPassaporteService _passaportes;

    public EncomendaMoradorController(IEncomendaService encomendas, IEncomendaPassaporteService passaportes)
    {
        _encomendas = encomendas;
        _passaportes = passaportes;
    }

    [HttpGet("contagens")]
    public async Task<ActionResult<MoradorEncomendaContagensDto>> Contagens(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        return Ok(await _encomendas.ObterContagensEncomendasMoradorAsync(idPessoa.Value, ct));
    }

    [HttpGet]
    public async Task<ActionResult> Listar(
        [FromQuery] byte? situacao,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        [FromQuery] DateTime? retiradaDe,
        [FromQuery] DateTime? retiradaAte,
        [FromQuery] string? transportadora,
        [FromQuery] string? codigoEncomenda,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();

        if (page is null)
            return Ok(await _encomendas.ListarEncomendasMoradorAsync(idPessoa.Value, situacao, ct));

        if (situacao is not byte sit
            || (sit != SituacaoEncomendaCodigos.Pendente && sit != SituacaoEncomendaCodigos.Retirado))
            return BadRequest("Situação inválida para listagem paginada.");

        if (sit == SituacaoEncomendaCodigos.Retirado && retiradaDe is null && retiradaAte is null)
            return BadRequest("Informe o período de retirada para listagem paginada de encomendas retiradas.");

        var pagina = await _encomendas.ListarEncomendasMoradorPaginadoAsync(
            idPessoa.Value,
            sit,
            page.Value,
            pageSize ?? 20,
            retiradaDe,
            retiradaAte,
            transportadora,
            codigoEncomenda,
            ct);
        return Ok(pagina);
    }

    [HttpGet("{idGuardaEncomenda:ulong}")]
    public async Task<ActionResult<GuardaEncomendaDetalheDto>> Obter(ulong idGuardaEncomenda, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var item = await _encomendas.ObterDetalheMoradorAsync(idGuardaEncomenda, idPessoa.Value, ct);
            return item is null ? NotFound() : Ok(item);
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
        }
    }

    [HttpGet("autorizacoes")]
    public async Task<ActionResult<IReadOnlyList<EncomendaAutorizacaoRetirada>>> ListarAutorizacoes(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        return Ok(await _encomendas.ListarAutorizacoesMoradorAsync(idPessoa.Value, ct));
    }

    [HttpGet("autorizacoes/pessoas")]
    public async Task<ActionResult<IReadOnlyList<PessoaAutorizacaoRetiradaLookupDto>>> ListarPessoasAutorizacao(
        [FromQuery] string? filter, CancellationToken ct)
    {
        if (IdPessoaAtual() is null) return Unauthorized();
        return Ok(await _encomendas.ListarPessoasParaAutorizacaoPermanenteAsync(filter, ct));
    }

    [HttpPost("autorizacoes/pontuais")]
    public async Task<ActionResult<IReadOnlyList<EncomendaAutorizacaoRetirada>>> CriarAutorizacoesPontuais(
        [FromBody] CriarAutorizacoesPontuaisRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var criadas = await _encomendas.CriarAutorizacoesPontuaisAsync(request, idPessoa.Value, viaPortaria: false, ct);
            return Ok(criadas);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("autorizacoes")]
    public async Task<ActionResult<EncomendaAutorizacaoRetirada>> CriarAutorizacao(
        [FromBody] CriarAutorizacaoRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var criada = await _encomendas.CriarAutorizacaoAsync(request, idPessoa.Value, viaPortaria: false, ct);
            return Created($"/api/morador/encomendas/autorizacoes/{criada.IdAutorizacaoRetirada}", criada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("passaportes/ativos")]
    public async Task<ActionResult<IReadOnlyList<PassaporteRetiradaResumoMoradorDto>>> ListarPassaportesAtivos(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        return Ok(await _passaportes.ListarAtivosMoradorAsync(idPessoa.Value, ct));
    }

    [HttpGet("passaportes/por-encomenda/{idGuardaEncomenda:ulong}")]
    public async Task<ActionResult<PassaporteRetiradaConsultaMoradorDto>> ConsultarPassaportePorEncomenda(
        ulong idGuardaEncomenda, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _passaportes.ConsultarPorEncomendaMoradorAsync(idGuardaEncomenda, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("passaportes/{idPassaporte:ulong}")]
    public async Task<ActionResult<PassaporteRetiradaConsultaMoradorDto>> ConsultarPassaporte(
        ulong idPassaporte, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _passaportes.ConsultarMoradorAsync(idPassaporte, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("passaportes")]
    public async Task<ActionResult<PassaporteRetiradaEmitidoDto>> EmitirPassaporte(
        [FromBody] EmitirPassaporteRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var emitido = await _passaportes.EmitirAsync(request, idPessoa.Value, ct);
            return Ok(emitido);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("passaportes/{idPassaporte:ulong}/reemitir")]
    public async Task<ActionResult<PassaporteRetiradaEmitidoDto>> ReemitirPassaporte(ulong idPassaporte, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _passaportes.ReemitirAsync(idPassaporte, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("passaportes/{idPassaporte:ulong}/cancelar")]
    public async Task<IActionResult> CancelarPassaporte(ulong idPassaporte, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            await _passaportes.CancelarAsync(idPassaporte, idPessoa.Value, ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("autorizacoes/{idAutorizacao:ulong}")]
    public async Task<ActionResult<MoradorAutorizacaoDetalheDto>> ObterAutorizacao(ulong idAutorizacao, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var detalhe = await _encomendas.ObterDetalheAutorizacaoMoradorAsync(idAutorizacao, idPessoa.Value, ct);
            return detalhe is null ? NotFound() : Ok(detalhe);
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
        }
    }

    [HttpPut("autorizacoes/pontuais")]
    public async Task<ActionResult<MoradorAutorizacaoDetalheDto>> EditarAutorizacaoPontual(
        [FromBody] EditarAutorizacaoPontualRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _encomendas.EditarAutorizacaoPontualMoradorAsync(request, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("autorizacoes/{idAutorizacao:ulong}/permanente")]
    public async Task<ActionResult<MoradorAutorizacaoDetalheDto>> EditarAutorizacaoPermanente(
        ulong idAutorizacao, [FromBody] EditarAutorizacaoPermanenteRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _encomendas.EditarAutorizacaoPermanenteMoradorAsync(idAutorizacao, request, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("autorizacoes/{idAutorizacao:ulong}/revogar")]
    public async Task<ActionResult<EncomendaAutorizacaoRetirada>> RevogarAutorizacao(ulong idAutorizacao, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var revogada = await _encomendas.RevogarAutorizacaoAsync(idAutorizacao, idPessoa.Value, ct);
            return Ok(revogada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    private uint? IdPessoaAtual()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }
}