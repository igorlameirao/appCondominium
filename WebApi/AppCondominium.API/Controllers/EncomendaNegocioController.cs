using System.Diagnostics;
using System.Security.Claims;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/encomenda")]
[Authorize]
[PermissionResource("GUARDAENCOMENDA")]
public class EncomendaNegocioController : ControllerBase
{
    private readonly IEncomendaService _encomendas;
    private readonly IEncomendaPassaporteService _passaportes;
    private readonly ILogger<EncomendaNegocioController> _logger;

    public EncomendaNegocioController(
        IEncomendaService encomendas,
        IEncomendaPassaporteService passaportes,
        ILogger<EncomendaNegocioController> logger)
    {
        _encomendas = encomendas;
        _passaportes = passaportes;
        _logger = logger;
    }

    [HttpGet("pendentes")]
    public async Task<ActionResult<IReadOnlyList<GuardaEncomendaResumoDto>>> ListarPendentes(CancellationToken ct)
        => Ok(await _encomendas.ListarPendentesPortariaAsync(ct));

    [HttpGet("contagens")]
    public async Task<ActionResult<PortariaEncomendaContagensDto>> ContagensPortaria(CancellationToken ct)
        => Ok(await _encomendas.ObterContagensEncomendasPortariaAsync(ct));

    [HttpGet("listagem")]
    public async Task<ActionResult<PagedResult<GuardaEncomendaResumoDto>>> ListarPaginado(
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        [FromQuery] byte? situacao = null,
        [FromQuery] uint? idUnidade = null,
        [FromQuery] uint? idVinculoDestinatario = null,
        [FromQuery] string? codigo = null,
        CancellationToken ct = default)
        => Ok(await _encomendas.ListarEncomendasPortariaPaginadoAsync(
            page,
            pageSize ?? 20,
            situacao,
            idUnidade,
            idVinculoDestinatario,
            codigo,
            ct));

    [HttpGet("{idGuardaEncomenda:ulong}")]
    public async Task<ActionResult<GuardaEncomendaDetalheDto>> Obter(ulong idGuardaEncomenda, CancellationToken ct)
    {
        var incluirDocumento = PermissionResourceAttribute.PermissaoNoToken(User, "GUARDAENCOMENDA", "Visualizar");
        var item = await _encomendas.ObterDetalhePortariaAsync(idGuardaEncomenda, incluirDocumento, ct);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpGet("{idGuardaEncomenda:ulong}/eventos")]
    public async Task<ActionResult<IReadOnlyList<EncomendaEventoDto>>> ListarEventos(ulong idGuardaEncomenda, CancellationToken ct)
    {
        try
        {
            return Ok(await _encomendas.ListarEventosPortariaAsync(idGuardaEncomenda, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("moradores-por-unidade/{idUnidade:uint}")]
    public async Task<ActionResult<IReadOnlyList<MoradorUnidadeLookupDto>>> MoradoresPorUnidade(uint idUnidade, CancellationToken ct)
        => Ok(await _encomendas.ListarMoradoresAtivosUnidadeAsync(idUnidade, ct));

    [HttpPost("receber")]
    public async Task<ActionResult<GuardaEncomenda>> Receber([FromBody] ReceberEncomendaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var http = Stopwatch.StartNew();
            var criada = await _encomendas.ReceberAsync(request, idPessoa.Value, ct);
            _logger.LogInformation(
                "POST receber HTTP diagnóstico idEncomenda={IdEncomenda} httpMs={HttpMs}",
                criada.IdGuardaEncomenda, http.ElapsedMilliseconds);
            return CreatedAtAction(nameof(Obter), new { idGuardaEncomenda = criada.IdGuardaEncomenda }, criada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("{idGuardaEncomenda:ulong}/retirar-manual")]
    public async Task<ActionResult<GuardaEncomenda>> RetirarManual(
        ulong idGuardaEncomenda, [FromBody] RetirarEncomendaManualRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var atualizada = await _encomendas.RetirarManualAsync(idGuardaEncomenda, request, idPessoa.Value, ct);
            return Ok(atualizada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("retirar-manual-lote")]
    public async Task<ActionResult<RetirarEncomendaManualLoteResponse>> RetirarManualLote(
        [FromBody] RetirarEncomendaManualLoteRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _encomendas.RetirarManualLoteAsync(request, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("autorizacoes")]
    public async Task<ActionResult<IReadOnlyList<EncomendaAutorizacaoRetirada>>> ListarAutorizacoes(
        [FromQuery] uint? idVinculoConcedente, [FromQuery] byte? situacao, CancellationToken ct)
        => Ok(await _encomendas.ListarAutorizacoesPortariaAsync(idVinculoConcedente, situacao, ct));

    [HttpGet("autorizacoes/pessoas")]
    public async Task<ActionResult<IReadOnlyList<PessoaAutorizacaoRetiradaLookupDto>>> ListarPessoasAutorizacao(
        [FromQuery] string? filter, CancellationToken ct)
    {
        if (IdPessoaAtual() is null) return Unauthorized();
        return Ok(await _encomendas.ListarPessoasParaAutorizacaoPermanenteAsync(filter, ct));
    }

    [HttpGet("autorizacoes/{idAutorizacao:ulong}")]
    public async Task<ActionResult<EncomendaAutorizacaoRetirada>> ObterAutorizacao(ulong idAutorizacao, CancellationToken ct)
    {
        var item = await _encomendas.ObterAutorizacaoPortariaAsync(idAutorizacao, ct);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost("autorizacoes")]
    public async Task<ActionResult<EncomendaAutorizacaoRetirada>> CriarAutorizacao(
        [FromBody] CriarAutorizacaoRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            var criada = await _encomendas.CriarAutorizacaoAsync(request, idPessoa.Value, viaPortaria: true, ct);
            return CreatedAtAction(nameof(ObterAutorizacao), new { idAutorizacao = criada.IdAutorizacaoRetirada }, criada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("passaportes/validar")]
    public async Task<ActionResult<ValidarPassaporteRetiradaResponse>> ValidarPassaporte(
        [FromBody] ValidarPassaporteRetiradaRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _passaportes.ValidarCredencialPortariaAsync(request, idPessoa.Value, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("passaportes/confirmar-retirada")]
    public async Task<ActionResult<ConfirmarRetiradaPassaporteResponse>> ConfirmarRetiradaPassaporte(
        [FromBody] ConfirmarRetiradaPassaporteRequest request, CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is null) return Unauthorized();
        try
        {
            return Ok(await _passaportes.ConfirmarRetiradaPortariaAsync(request, idPessoa.Value, ct));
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