using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/chamado/anexos")]
[Authorize]
public sealed class ChamadoArquivoController(IChamadoService chamados, ICondominioContext tenant,
    IPermissionResolver permissoes) : ChamadoControllerBase(tenant, permissoes)
{
    [HttpGet("{idAnexo:ulong}/conteudo")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public Task<IActionResult> Conteudo(ulong idAnexo, CancellationToken ct) =>
        ExecutarAsync(async pessoa =>
        {
            var admin = await TemPermissaoAsync(pessoa, "Visualizar", ct);
            var anexo = await chamados.LerAnexoComTipoAsync(idAnexo, pessoa, admin, ct);
            if (anexo is null) return NotFound();
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            return File(anexo.Value.Stream, anexo.Value.ContentType);
        }, ct);

    [HttpPut("{idHistorico:ulong}")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(LimiteRequisicaoImagens)]
    public Task<IActionResult> RetomarPublicacao(ulong idHistorico, [FromForm] List<IFormFile>? arquivos, CancellationToken ct) =>
        ExecutarAsync(pessoa => ComImagensAsync(arquivos, async entradas =>
        {
            var admin = await TemPermissaoAsync(pessoa, "Alterar", ct) || await TemPermissaoAsync(pessoa, "Incluir", ct);
            await chamados.AnexarImagensAoHistoricoAsync(idHistorico, pessoa, admin, entradas, ct);
            return NoContent();
        }), ct);
}
