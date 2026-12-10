using AppCondominium.API.Authorization;
using AppCondominium.API.Storage;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/app-banner")]
[Authorize]
public sealed class AppBannerArquivoController : ControllerBase
{
    private readonly ICondominioContext _tenant;
    private readonly ArquivoAplicacao _arquivos;
    private readonly StorageObjectKeyBuilder _chaves;
    private readonly AppDbContext _db;

    public AppBannerArquivoController(
        ICondominioContext tenant, ArquivoAplicacao arquivos, StorageObjectKeyBuilder chaves, AppDbContext db)
    {
        _tenant = tenant;
        _arquivos = arquivos;
        _chaves = chaves;
        _db = db;
    }

    [PermissionResource("APPBANNER")]
    [HttpPut("upload/{sessao:guid}/{tipo}")]
    [RequestSizeLimit(StorageMedia.ImagemBannerMaxBytes + 1024)]
    public Task<IActionResult> UploadStaging(Guid sessao, string tipo, IFormFile? arquivo, CancellationToken ct)
    {
        var condo = RequireTenant();
        if (tipo is not ("lateral" or "arte-completa"))
            return Task.FromResult<IActionResult>(BadRequest());
        return _arquivos.SalvarAsync(
            arquivo,
            _chaves.BannerUploadStaging(condo, sessao, tipo),
            StorageMedia.ImagemBannerMaxBytes,
            StorageMedia.ImagensBanner,
            ct);
    }

    [HttpGet("{idBanner:uint}/{tipo}")]
    [HttpHead("{idBanner:uint}/{tipo}")]
    public async Task<IActionResult> Ler(uint idBanner, string tipo, CancellationToken ct)
    {
        var condo = RequireTenant();
        var radical = await ObterChaveAsync(condo, idBanner, tipo, ct);
        if (radical is null) return NotFound();
        return await _arquivos.LerAsync(radical, HttpMethods.IsHead(Request.Method), ct);
    }

    [PermissionResource("APPBANNER")]
    [HttpPut("{idBanner:uint}/{tipo}")]
    [RequestSizeLimit(StorageMedia.ImagemBannerMaxBytes + 1024)]
    public async Task<IActionResult> Substituir(uint idBanner, string tipo, IFormFile? arquivo, CancellationToken ct)
    {
        var condo = RequireTenant();
        if (tipo is not ("lateral" or "arte-completa"))
            return BadRequest();

        var banner = await _db.AppBanner.FirstOrDefaultAsync(
            b => b.IdCondominio == condo && b.IdBanner == idBanner, ct);
        if (banner is null) return NotFound();

        var guid = Guid.NewGuid();
        var radical = tipo == "lateral"
            ? _chaves.BannerLateral(condo, idBanner, guid)
            : _chaves.BannerArteCompleta(condo, idBanner, guid);
        var antigo = tipo == "lateral" ? banner.ChaveImagemLateral : banner.ChaveArteCompleta;

        var resultado = await _arquivos.SalvarAsync(
            arquivo, radical, StorageMedia.ImagemBannerMaxBytes, StorageMedia.ImagensBanner, ct);
        if (resultado is not NoContentResult)
            return resultado;

        if (tipo == "lateral") banner.ChaveImagemLateral = radical;
        else banner.ChaveArteCompleta = radical;
        banner.VersaoConteudo++;
        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrEmpty(antigo) && antigo != radical)
            await _arquivos.ExcluirAsync(antigo, ct);

        return resultado;
    }

    private async Task<string?> ObterChaveAsync(uint condo, uint idBanner, string tipo, CancellationToken ct)
    {
        var banner = await _db.AppBanner.AsNoTracking()
            .FirstOrDefaultAsync(b => b.IdCondominio == condo && b.IdBanner == idBanner, ct);
        if (banner is null) return null;
        return tipo switch
        {
            "lateral" => banner.ChaveImagemLateral,
            "arte-completa" => banner.ChaveArteCompleta,
            _ => null
        };
    }

    private uint RequireTenant() => _tenant.IdCondominio
        ?? throw new InvalidOperationException("Condomínio não selecionado.");
}