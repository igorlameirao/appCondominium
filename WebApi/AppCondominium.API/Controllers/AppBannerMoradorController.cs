using System.Security.Claims;
using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/app-banner")]
[Authorize]
public sealed class AppBannerMoradorController(
    IAppBannerService banners,
    ICondominioContext tenant,
    AppDbContext db) : ControllerBase
{
    [HttpGet("ativos")]
    public async Task<ActionResult<AppBannerAtivosMoradorResposta>> Ativos(
        [FromQuery] uint? codigoPapelVinculo,
        [FromQuery] uint? idPerfil,
        CancellationToken ct)
    {
        var idCondominio = tenant.IdCondominio
            ?? throw new InvalidOperationException("Condomínio não selecionado.");
        var idPessoa = uint.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        if (codigoPapelVinculo is null || idPerfil is null)
        {
            var hoje = PessoaVinculoAtivo.HojeUtc();
            var vinculos = await db.PessoaVinculo.AsNoTracking()
                .Where(v => v.IdCondominio == idCondominio && v.IdPessoa == idPessoa)
                .Select(v => new { v.CodigoPapelVinculo, v.IdPerfil, v.DataInicio, v.DataFim })
                .ToListAsync(ct);
            var ativo = vinculos.FirstOrDefault(v =>
                PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje));
            codigoPapelVinculo ??= ativo?.CodigoPapelVinculo;
            idPerfil ??= ativo?.IdPerfil;
        }

        return Ok(await banners.ListarAtivosMoradorAsync(
            idCondominio, idPessoa, codigoPapelVinculo, idPerfil, ct));
    }
}