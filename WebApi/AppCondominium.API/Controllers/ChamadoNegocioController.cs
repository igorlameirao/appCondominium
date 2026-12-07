using AppCondominium.API.Authorization;
using AppCondominium.Application.Chamados;
using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/chamado")]
[Authorize]
public sealed class ChamadoNegocioController(IChamadoService chamados, ICondominioContext tenant,
    IPermissionResolver permissoes) : ChamadoControllerBase(tenant, permissoes)
{
    [HttpGet]
    [HttpGet("listagem")]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> Listar([FromQuery] ChamadoFiltroAdminDto filtro, CancellationToken ct) =>
        ExecutarAsync(async _ => Ok(await chamados.ListarAdminAsync(filtro, ct)), ct, "Visualizar");

    [HttpGet("{idChamado:ulong}")]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> Obter(ulong idChamado, CancellationToken ct) =>
        ExecutarAsync(async pessoa => await chamados.ObterAsync(idChamado, pessoa, true, ct) is { } dto
            ? Ok(dto) : NotFound(), ct, "Visualizar");

    [HttpGet("{idChamado:ulong}/historico")]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> Historico(ulong idChamado, CancellationToken ct) =>
        ExecutarAsync(async pessoa => await chamados.ObterAsync(idChamado, pessoa, true, ct) is { } dto
            ? Ok(dto.Historico) : NotFound(), ct, "Visualizar");

    [HttpGet("opcoes-visibilidade")]
    public Task<IActionResult> Opcoes([FromQuery] uint idVinculo, CancellationToken ct) =>
        ExecutarAsync(async pessoa => Ok(await chamados.ObterOpcoesVisibilidadeAsync(pessoa, idVinculo, true, ct)), ct, "Incluir");

    [HttpGet("solicitantes-elegiveis")]
    public Task<IActionResult> Solicitantes([FromQuery] int page = 1, [FromQuery] int pageSize = 30, [FromQuery] string? filter = null, CancellationToken ct = default) =>
        ExecutarAsync(async _ => Ok(await chamados.ListarSolicitantesElegiveisAsync(page, pageSize, filter, ct)), ct, "Incluir");

    [HttpGet("filtro-solicitantes")]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> FiltroSolicitantes(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 100, [FromQuery] string? filter = null, CancellationToken ct = default) =>
        ExecutarAsync(async _ => Ok(await chamados.ListarSolicitantesParaFiltroAsync(page, pageSize, filter, ct)), ct, "Visualizar");

    [HttpPost]
    [Consumes("application/json")]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> Abrir([FromBody] AbrirChamadoAdminRequest req, CancellationToken ct) => AbrirCore(req, null, ct);

    [HttpPost]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)] // O Swagger documenta o contrato JSON para o mesmo verbo e caminho.
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    [PermissionResource("CHAMADO")]
    public Task<IActionResult> AbrirComImagens([FromForm] AbrirChamadoAdminRequest req, [FromForm] List<IFormFile>? arquivos, CancellationToken ct) =>
        AbrirCore(req, arquivos, ct);

    private Task<IActionResult> AbrirCore(AbrirChamadoAdminRequest req, IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
        {
            var dto = await chamados.AbrirAdminAsync(req, pessoa, entradas, ChavePublicacao, ct);
            return CreatedAtAction(nameof(Obter), new { idChamado = dto.IdChamado }, dto);
        }), ct, "Incluir");

    [HttpPost("{idChamado:ulong}/confirmar-recebimento")]
    public Task<IActionResult> Confirmar(ulong idChamado, [FromQuery] uint? idVinculo, CancellationToken ct) =>
        AlterarAsync(pessoa => chamados.ConfirmarRecebimentoAsync(idChamado, pessoa, idVinculo, ct), ct);

    [HttpPost("{idChamado:ulong}/atualizacoes")]
    [Consumes("application/json")]
    public Task<IActionResult> Atualizar(ulong idChamado, [FromBody] ChamadoMensagemRequest req, [FromQuery] uint? idVinculo, CancellationToken ct) =>
        AtualizarCore(idChamado, req.Mensagem, idVinculo, null, ct);

    [HttpPost("{idChamado:ulong}/atualizacoes")]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)]
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> AtualizarComImagens(ulong idChamado, [FromForm] string mensagem,
        [FromForm] List<IFormFile>? arquivos, [FromQuery] uint? idVinculo, CancellationToken ct) =>
        AtualizarCore(idChamado, mensagem, idVinculo, arquivos, ct);

    private Task<IActionResult> AtualizarCore(ulong idChamado, string mensagem, uint? idVinculo, IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
            Ok(await chamados.PublicarAtualizacaoAdminAsync(idChamado, mensagem, pessoa, idVinculo, entradas, ChavePublicacao, ct))), ct, "Alterar");

    [HttpPatch("{idChamado:ulong}/visibilidade")]
    public Task<IActionResult> Visibilidade(ulong idChamado, [FromBody] ChamadoAlterarVisibilidadeRequest req,
        [FromQuery] uint? idVinculo, CancellationToken ct) =>
        AlterarAsync(pessoa => chamados.AlterarVisibilidadeAsync(idChamado, req.Visibilidade, pessoa, idVinculo, ct), ct);

    [HttpPost("{idChamado:ulong}/finalizar")]
    [Consumes("application/json")]
    public Task<IActionResult> Finalizar(ulong idChamado, [FromBody] ChamadoMensagemRequest req,
        [FromQuery] uint? idVinculo, CancellationToken ct) =>
        FinalizarCore(idChamado, req.Mensagem, idVinculo, null, ct);

    [HttpPost("{idChamado:ulong}/finalizar")]
    [Consumes("multipart/form-data")]
    [ApiExplorerSettings(IgnoreApi = true)]
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> FinalizarComImagens(ulong idChamado, [FromForm] string mensagem,
        [FromForm] List<IFormFile>? arquivos, [FromQuery] uint? idVinculo, CancellationToken ct) =>
        FinalizarCore(idChamado, mensagem, idVinculo, arquivos, ct);

    private Task<IActionResult> FinalizarCore(ulong idChamado, string mensagem, uint? idVinculo,
        IReadOnlyList<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
        {
            await chamados.FinalizarAsync(idChamado, mensagem, pessoa, idVinculo, entradas, ChavePublicacao, ct);
            return NoContent();
        }), ct, "Alterar");

    [HttpPost("{idChamado:ulong}/cancelar")]
    public Task<IActionResult> Cancelar(ulong idChamado, [FromBody] ChamadoCancelarAdminRequest req,
        [FromQuery] uint? idVinculo, CancellationToken ct) =>
        AlterarAsync(pessoa => chamados.CancelarAdminAsync(idChamado, req.Justificativa, pessoa, idVinculo, ct), ct);

    [HttpPost("reabertura/{idSolicitacao:ulong}/aprovar")]
    public Task<IActionResult> Aprovar(ulong idSolicitacao, CancellationToken ct) =>
        AlterarAsync(pessoa => chamados.AprovarReaberturaAsync(idSolicitacao, pessoa, ct), ct);

    [HttpPost("reabertura/{idSolicitacao:ulong}/rejeitar")]
    public Task<IActionResult> Rejeitar(ulong idSolicitacao, [FromBody] ChamadoReaberturaDecisaoRequest req, CancellationToken ct) =>
        AlterarAsync(pessoa => chamados.RejeitarReaberturaAsync(idSolicitacao, req.Justificativa ?? "", pessoa, ct), ct);

    [HttpGet("config/notificacao-destinatarios")]
    public Task<IActionResult> ObterDestinatarios(CancellationToken ct) =>
        ExecutarAsync(async _ => Ok(await chamados.ObterDestinatariosNotificacaoAsync(ct)), ct, "Alterar");

    [HttpPut("config/notificacao-destinatarios")]
    public Task<IActionResult> SalvarDestinatarios([FromBody] ChamadoNotificacaoDestinatariosDto dto, CancellationToken ct) =>
        AlterarAsync(_ => chamados.SalvarDestinatariosNotificacaoAsync(dto, ct), ct);

    [HttpGet("config/notificacao-destinatarios/candidatos")]
    public Task<IActionResult> BuscarCandidatos([FromQuery] string? termo, CancellationToken ct) =>
        ExecutarAsync(async _ => Ok(await chamados.BuscarCandidatosDestinatarioAsync(termo, ct)), ct, "Alterar");

    private Task<IActionResult> AlterarAsync(Func<uint, Task> comando, CancellationToken ct) =>
        ExecutarAsync(async pessoa => { await comando(pessoa); return NoContent(); }, ct, "Alterar");
}
