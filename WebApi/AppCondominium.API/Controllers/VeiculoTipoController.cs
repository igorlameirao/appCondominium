using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Exceptions;
using AppCondominium.Application.Validation;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/veiculotipo")]
[Authorize]
[PermissionResource("VEICULOTIPO")]
public sealed class VeiculoTipoController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        [FromQuery] string? filter = null, [FromQuery] bool? ativo = null, CancellationToken ct = default)
    {
        var q = db.VeiculoTipo.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter) && filter.Trim().Length >= 3)
            q = q.Where(t => t.Nome.Contains(filter.Trim()));
        if (ativo is bool a) q = q.Where(t => t.Ativo == a);
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(t => t.Nome).ThenBy(t => t.IdVeiculoTipo)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return Ok(new PagedResult<VeiculoTipoDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        });
    }

    [HttpGet("ativos")]
    public async Task<IActionResult> ListarAtivos(CancellationToken ct) =>
        Ok(await db.VeiculoTipo.AsNoTracking().Where(t => t.Ativo)
            .OrderBy(t => t.Nome)
            .Select(t => Map(t)).ToListAsync(ct));

    [HttpGet("{idVeiculoTipo:uint}")]
    public async Task<IActionResult> Obter(uint idVeiculoTipo, CancellationToken ct) =>
        await db.VeiculoTipo.AsNoTracking().SingleOrDefaultAsync(t => t.IdVeiculoTipo == idVeiculoTipo, ct) is { } item
            ? Ok(Map(item)) : NotFound();

    [HttpPost]
    public async Task<IActionResult> Incluir([FromBody] VeiculoTipoRequest req, CancellationToken ct)
    {
        if (!TentarNome(req, out var nome)) return BadRequest(new { message = "Informe um nome com até 50 caracteres." });
        if (await db.VeiculoTipo.AnyAsync(t => t.Nome == nome, ct))
            return Conflict(new { message = "Já existe um tipo com este nome." });

        var item = new VeiculoTipo { Nome = nome, Ativo = req.Ativo };
        db.VeiculoTipo.Add(item);
        try
        {
            await VeiculoCatalogoPersistencia.SalvarAsync(() => db.SaveChangesAsync(ct), "Já existe um tipo com este nome.", ct);
        }
        catch (RegistroConflitanteException ex)
        {
            return Conflict(new { message = ex.Message });
        }

        return CreatedAtAction(nameof(Obter), new { idVeiculoTipo = item.IdVeiculoTipo }, Map(item));
    }

    [HttpPut("{idVeiculoTipo:uint}")]
    public async Task<IActionResult> Alterar(uint idVeiculoTipo, [FromBody] VeiculoTipoRequest req, CancellationToken ct)
    {
        var item = await db.VeiculoTipo.SingleOrDefaultAsync(t => t.IdVeiculoTipo == idVeiculoTipo, ct);
        if (item is null) return NotFound();
        if (!TentarNome(req, out var nome)) return BadRequest(new { message = "Informe um nome com até 50 caracteres." });
        if (await db.VeiculoTipo.AnyAsync(t => t.Nome == nome && t.IdVeiculoTipo != idVeiculoTipo, ct))
            return Conflict(new { message = "Já existe um tipo com este nome." });

        item.Nome = nome;
        item.Ativo = req.Ativo;
        try
        {
            await VeiculoCatalogoPersistencia.SalvarAsync(() => db.SaveChangesAsync(ct), "Já existe um tipo com este nome.", ct);
        }
        catch (RegistroConflitanteException ex)
        {
            return Conflict(new { message = ex.Message });
        }

        return NoContent();
    }

    [HttpDelete("{idVeiculoTipo:uint}")]
    public async Task<IActionResult> Excluir(uint idVeiculoTipo, CancellationToken ct)
    {
        var item = await db.VeiculoTipo.SingleOrDefaultAsync(t => t.IdVeiculoTipo == idVeiculoTipo, ct);
        if (item is null) return NotFound();
        if (await db.VeiculoModelo.AnyAsync(m => m.IdVeiculoTipo == idVeiculoTipo && !m.Excluido, ct))
            return Conflict(new { message = "O tipo está em uso por modelos ativos. Inative-o para impedir novos vínculos." });
        db.VeiculoTipo.Remove(item);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static bool TentarNome(VeiculoTipoRequest req, out string nome)
    {
        nome = VeiculoCatalogoValidacao.NormalizarNome(req.Nome);
        return nome.Length is > 0 and <= 50;
    }

    private static VeiculoTipoDto Map(VeiculoTipo t) => new()
    {
        IdVeiculoTipo = t.IdVeiculoTipo,
        Nome = t.Nome,
        Ativo = t.Ativo
    };
}