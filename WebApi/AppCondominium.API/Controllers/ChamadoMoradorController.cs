using AppCondominium.Application.Chamados;
using AppCondominium.Application.Interfaces;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/morador/chamados")]
[Authorize]
public sealed class ChamadoMoradorController(IChamadoService chamados, ICondominioContext tenant,
    IPermissionResolver permissoes, AppDbContext db) : ChamadoControllerBase(tenant, permissoes)
{
    [HttpGet]
    [HttpGet("meus")]
    public Task<IActionResult> Meus([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) =>
        ExecutarAsync(async pessoa => Ok(await chamados.ListarMeusMoradorAsync(pessoa, page, pageSize, ct)), ct);

    [HttpGet("publicos")]
    public Task<IActionResult> Publicos([FromQuery] uint idVinculo, [FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        CancellationToken ct = default) =>
        ExecutarAsync(async pessoa => Ok(await chamados.ListarPublicosMoradorAsync(pessoa, idVinculo, page, pageSize, ct)), ct);

    [HttpGet("acompanhando")]
    public Task<IActionResult> Acompanhando([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) =>
        ExecutarAsync(async pessoa => Ok(await chamados.ListarAcompanhandoMoradorAsync(pessoa, page, pageSize, ct)), ct);

    [HttpGet("opcoes-visibilidade")]
    public Task<IActionResult> Opcoes([FromQuery] uint idVinculo, CancellationToken ct) =>
        ExecutarAsync(async pessoa => Ok(await chamados.ObterOpcoesVisibilidadeAsync(pessoa, idVinculo, false, ct)), ct);

    [HttpGet("categorias")]
    public Task<IActionResult> Categorias(CancellationToken ct) =>
        ExecutarAsync(async _ => Ok(await db.CategoriaChamado.AsNoTracking().Where(c => c.Ativo)
            .OrderBy(c => c.Ordem).ThenBy(c => c.Nome)
            .Select(c => new { c.IdCategoriaChamado, c.Nome, c.Ordem }).ToListAsync(ct)), ct);

    [HttpPost]
    [Consumes("application/json")]
    public Task<IActionResult> Abrir([FromBody] AbrirChamadoMoradorRequest req, CancellationToken ct) =>
        AbrirCore(req, null, ct);

    [HttpPost]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)] // O Swagger documenta o contrato JSON para o mesmo verbo e caminho.
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> AbrirComImagens([FromForm] AbrirChamadoMoradorRequest req, [FromForm] List<IFormFile>? arquivos, CancellationToken ct) =>
        AbrirCore(req, arquivos, ct);

    private Task<IActionResult> AbrirCore(AbrirChamadoMoradorRequest req, IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
        {
            var dto = await chamados.AbrirMoradorAsync(req, pessoa, entradas, ChavePublicacao, ct);
            return CreatedAtAction(nameof(Obter), new { idChamado = dto.IdChamado }, dto);
        }), ct);

    [HttpGet("{idChamado:ulong}")]
    public Task<IActionResult> Obter(ulong idChamado, CancellationToken ct) =>
        ExecutarAsync(async pessoa => await chamados.ObterAsync(idChamado, pessoa, false, ct) is { } dto
            ? Ok(dto) : NotFound(), ct);

    [HttpGet("{idChamado:ulong}/historico")]
    public Task<IActionResult> Historico(ulong idChamado, CancellationToken ct) =>
        ExecutarAsync(async pessoa => await chamados.ObterAsync(idChamado, pessoa, false, ct) is { } dto
            ? Ok(dto.Historico) : NotFound(), ct);

    [HttpPost("{idChamado:ulong}/cancelar")]
    public Task<IActionResult> Cancelar(ulong idChamado, [FromQuery] uint idVinculo, CancellationToken ct) =>
        ExecutarAsync(async pessoa => { await chamados.CancelarMoradorAsync(idChamado, pessoa, idVinculo, ct); return NoContent(); }, ct);

    [HttpPost("{idChamado:ulong}/complementos")]
    [Consumes("application/json")]
    public Task<IActionResult> Complementar(ulong idChamado, [FromBody] ChamadoMensagemRequest req,
        [FromQuery] uint idVinculo, CancellationToken ct) => ComplementarCore(idChamado, req.Mensagem, idVinculo, null, ct);

    [HttpPost("{idChamado:ulong}/complementos")]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)]
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> ComplementarComImagens(ulong idChamado, [FromForm] string mensagem,
        [FromQuery] uint idVinculo, [FromForm] List<IFormFile>? arquivos, CancellationToken ct) =>
        ComplementarCore(idChamado, mensagem, idVinculo, arquivos, ct);

    private Task<IActionResult> ComplementarCore(ulong idChamado, string mensagem, uint idVinculo, IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
            Ok(await chamados.ComplementoAutorAsync(idChamado, mensagem, pessoa, idVinculo, entradas, ChavePublicacao, ct))), ct);

    [HttpPost("{idChamado:ulong}/seguir")]
    public Task<IActionResult> Seguir(ulong idChamado, [FromQuery] uint idVinculo, CancellationToken ct) =>
        ExecutarAsync(async pessoa => { await chamados.SeguirAsync(idChamado, pessoa, idVinculo, ct); return NoContent(); }, ct);

    [HttpPost("{idChamado:ulong}/deixar-de-seguir")]
    public Task<IActionResult> DeixarDeSeguir(ulong idChamado, [FromQuery] uint idVinculo, CancellationToken ct) =>
        ExecutarAsync(async pessoa => { await chamados.DeixarDeSeguirAsync(idChamado, pessoa, idVinculo, ct); return NoContent(); }, ct);

    [HttpPost("{idChamado:ulong}/solicitar-reabertura")]
    [Consumes("application/json")]
    public Task<IActionResult> SolicitarReabertura(ulong idChamado, [FromQuery] uint idVinculo, [FromBody] ChamadoMensagemRequest req, CancellationToken ct) =>
        SolicitarReaberturaCore(idChamado, req.Mensagem, idVinculo, null, ct);

    [HttpPost("{idChamado:ulong}/solicitar-reabertura")]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)]
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> SolicitarReaberturaComImagens(ulong idChamado, [FromQuery] uint idVinculo,
        [FromForm] string mensagem, [FromForm] List<IFormFile>? arquivos, CancellationToken ct) =>
        SolicitarReaberturaCore(idChamado, mensagem, idVinculo, arquivos, ct);

    private Task<IActionResult> SolicitarReaberturaCore(ulong idChamado, string mensagem, uint idVinculo,
        IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
            Ok(new ChamadoHistoricoCriadoDto
            {
                IdChamadoHistorico = await chamados.SolicitarReaberturaAsync(
                    idChamado, mensagem, pessoa, idVinculo, entradas, ChavePublicacao, ct)
            })), ct);
}
