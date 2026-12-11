using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Meteorologia;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/painel")]
[Authorize]
public sealed class PainelInicioController(IPrevisaoTempoService previsao, ICondominioContext tenant) : ControllerBase
{
    [HttpGet("previsao-tempo")]
    public async Task<ActionResult<PrevisaoTempoRespostaDto>> PrevisaoTempo(CancellationToken ct)
    {
        var idCondominio = tenant.IdCondominio
            ?? throw new InvalidOperationException("Condomínio não selecionado.");
        var dto = await previsao.ObterParaCondominioAsync(idCondominio, ct);
        return Ok(dto);
    }
}