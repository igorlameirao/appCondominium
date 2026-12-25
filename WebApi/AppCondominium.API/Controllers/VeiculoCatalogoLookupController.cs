using AppCondominium.API.Authorization;
using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculo/catalogo")]
[Authorize]
public sealed class VeiculoCatalogoLookupController(IVeiculoCatalogoLookupService lookups) : ControllerBase
{
    [HttpGet("tipos")]
  [PermissionResource("VEICULO")]
    public async Task<ActionResult> Tipos(CancellationToken ct) =>
        Ok(await lookups.TiposAtivosAsync(ct));

    [HttpGet("tipos/operacional")]
    [PermissionResource("VEICULOACESSO")]
    public Task<ActionResult> TiposOperacional(CancellationToken ct) => Tipos(ct);

    [HttpGet("fabricantes")]
    [PermissionResource("VEICULO")]
    public async Task<ActionResult> Fabricantes(CancellationToken ct) =>
        Ok(await lookups.FabricantesAtivosAsync(ct));

    [HttpGet("fabricantes/operacional")]
    [PermissionResource("VEICULOACESSO")]
    public Task<ActionResult> FabricantesOperacional(CancellationToken ct) => Fabricantes(ct);

    [HttpGet("modelos")]
    [PermissionResource("VEICULO")]
    public async Task<ActionResult> Modelos(
        [FromQuery] uint? idFabricante, [FromQuery] uint? idTipo, CancellationToken ct) =>
        Ok(await lookups.ModelosAtivosAsync(idFabricante, idTipo, ct));

    [HttpGet("modelos/operacional")]
    [PermissionResource("VEICULOACESSO")]
    public Task<ActionResult> ModelosOperacional(
        [FromQuery] uint? idFabricante, [FromQuery] uint? idTipo, CancellationToken ct) =>
        Modelos(idFabricante, idTipo, ct);
}