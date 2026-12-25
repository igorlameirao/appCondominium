using AppCondominium.API.Authorization;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculoconfig")]
[Authorize]
[PermissionResource("VEICULOCONFIG")]
public sealed class VeiculoConfigController(IVeiculoConfigService service) : ControllerBase
{
    [HttpGet]
    public Task<ActionResult<VeiculoConfigDto>> Obter(CancellationToken ct) =>
        ObterCore(ct);

    [HttpPut]
    public async Task<ActionResult<VeiculoConfigDto>> Atualizar(
        [FromBody] VeiculoConfigUpdateRequest req, CancellationToken ct) =>
        Ok(await service.AtualizarAsync(req, ct));

    private async Task<ActionResult<VeiculoConfigDto>> ObterCore(CancellationToken ct) =>
        Ok(await service.ObterAsync(ct));
}