using System.Security.Claims;
using AppCondominium.API.Authorization;
using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/app-banner")]
[Authorize]
[PermissionResource("APPBANNER")]
public sealed class AppBannerController(IAppBannerService banners, ICondominioContext tenant) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AppBannerListarResultado>> Listar([FromQuery] AppBannerListarFiltro filtro, CancellationToken ct) =>
        Ok(await banners.ListarAsync(RequireTenant(), filtro, ct));

    [HttpGet("{id:uint}")]
    public async Task<ActionResult<AppBannerDetalheDto>> Obter(uint id, CancellationToken ct)
    {
        var item = await banners.ObterAsync(RequireTenant(), id, ct);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<AppBannerDetalheDto>> Criar([FromBody] AppBannerSalvarRequest body, CancellationToken ct)
    {
        try
        {
            return Ok(await banners.CriarAsync(RequireTenant(), RequireIdPessoa(), body, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id:uint}")]
    public async Task<ActionResult<AppBannerDetalheDto>> Atualizar(uint id, [FromBody] AppBannerSalvarRequest body, CancellationToken ct)
    {
        try
        {
            return Ok(await banners.AtualizarAsync(RequireTenant(), id, RequireIdPessoa(), body, ct));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("{id:uint}/duplicar")]
    public async Task<ActionResult<AppBannerDetalheDto>> Duplicar(uint id, CancellationToken ct) =>
        Ok(await banners.DuplicarParaEdicaoAsync(RequireTenant(), id, ct));

    [HttpPatch("{id:uint}/situacao")]
    public async Task<IActionResult> Situacao(uint id, [FromBody] byte situacao, CancellationToken ct)
    {
        try
        {
            await banners.DefinirSituacaoAsync(RequireTenant(), id, RequireIdPessoa(), situacao, ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{id:uint}")]
    public async Task<IActionResult> Excluir(uint id, CancellationToken ct)
    {
        await banners.ExcluirDefinitivoAsync(RequireTenant(), id, ct);
        return NoContent();
    }

    [HttpPut("ordenacao")]
    public async Task<IActionResult> Ordenar([FromBody] List<AppBannerOrdenacaoItem> itens, CancellationToken ct)
    {
        await banners.ReordenarAsync(RequireTenant(), RequireIdPessoa(), itens, ct);
        return NoContent();
    }

    [HttpPatch("{id:uint}/ordem")]
    public async Task<IActionResult> MoverOrdem(uint id, [FromQuery] int direcao, CancellationToken ct)
    {
        try
        {
            await banners.MoverOrdemAsync(RequireTenant(), id, direcao, RequireIdPessoa(), ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private uint RequireTenant() => tenant.IdCondominio
        ?? throw new InvalidOperationException("Condomínio não selecionado.");

    private uint RequireIdPessoa() =>
        uint.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new InvalidOperationException("Usuário não identificado."));
}