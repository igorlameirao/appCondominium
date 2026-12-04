using System.Diagnostics;
using AppCondominium.API.Authorization;
using AppCondominium.API.Storage;
using AppCondominium.Application.Storage;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/encomenda")]
[Authorize]
[PermissionResource("GUARDAENCOMENDA")]
public class EncomendaArquivoController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ArquivoAplicacao _arquivos;
    private readonly StorageObjectKeyBuilder _chaves;
    private readonly ILogger<EncomendaArquivoController> _logger;

    public EncomendaArquivoController(
        AppDbContext db,
        ArquivoAplicacao arquivos,
        StorageObjectKeyBuilder chaves,
        ILogger<EncomendaArquivoController> logger)
    {
        _db = db;
        _arquivos = arquivos;
        _chaves = chaves;
        _logger = logger;
    }

    [HttpGet("{idGuardaEncomenda:ulong}/foto")]
    [HttpHead("{idGuardaEncomenda:ulong}/foto")]
    public async Task<IActionResult> ObterFoto(ulong idGuardaEncomenda, CancellationToken ct)
    {
        var radical = await RadicalAsync(idGuardaEncomenda, ct);
        if (radical == null)
            return NotFound();
        return await _arquivos.LerAsync(radical, HttpMethods.IsHead(Request.Method), ct);
    }

    [HttpPut("{idGuardaEncomenda:ulong}/foto")]
    [RequestSizeLimit(StorageMedia.ImagemEncomendaMaxBytes + 1024)]
    public async Task<IActionResult> SalvarFoto(ulong idGuardaEncomenda, IFormFile? arquivo, CancellationToken ct)
    {
        var total = Stopwatch.StartNew();
        var encomenda = await _db.GuardaEncomenda.FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (encomenda?.IdCondominio is not uint idCondominio)
            return NotFound();

        var radical = _chaves.FotoEncomenda(idCondominio, idGuardaEncomenda);
        var armazenamento = Stopwatch.StartNew();
        var result = await _arquivos.SalvarAsync(
            arquivo, radical, StorageMedia.ImagemEncomendaMaxBytes, StorageMedia.ImagensTema, ct);
        if (result is not NoContentResult)
            return result;

        encomenda.ChaveFotoEncomenda = radical;
        await _db.SaveChangesAsync(ct);
        _logger.LogInformation(
            "Upload foto encomenda {IdEncomenda}: {TotalMs}ms total (armazenamento {ArmazenamentoMs}ms)",
            idGuardaEncomenda, total.ElapsedMilliseconds, armazenamento.ElapsedMilliseconds);
        return new NoContentResult();
    }

    [HttpDelete("{idGuardaEncomenda:ulong}/foto")]
    public async Task<IActionResult> RemoverFoto(ulong idGuardaEncomenda, CancellationToken ct)
    {
        var encomenda = await _db.GuardaEncomenda.FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (encomenda?.IdCondominio is not uint idCondominio)
            return NotFound();

        var radical = _chaves.FotoEncomenda(idCondominio, idGuardaEncomenda);
        var result = await _arquivos.ExcluirAsync(radical, ct);
        encomenda.ChaveFotoEncomenda = null;
        await _db.SaveChangesAsync(ct);
        return result;
    }

    private async Task<string?> RadicalAsync(ulong idGuardaEncomenda, CancellationToken ct)
    {
        var encomenda = await _db.GuardaEncomenda.AsNoTracking()
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (encomenda?.IdCondominio is not uint idCondominio)
            return null;
        return _chaves.FotoEncomenda(idCondominio, idGuardaEncomenda);
    }
}