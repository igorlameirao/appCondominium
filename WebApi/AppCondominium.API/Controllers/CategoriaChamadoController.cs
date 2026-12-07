using AppCondominium.API.Authorization;
using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/categoriachamado")]
[Authorize]
[PermissionResource("CATEGORIACHAMADO")]
public sealed class CategoriaChamadoController(AppDbContext db, ICondominioContext tenant) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        [FromQuery] string? filter = null, [FromQuery] bool? ativo = null, CancellationToken ct = default)
    {
        var q = db.CategoriaChamado.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter)) q = q.Where(c => c.Nome!.Contains(filter.Trim()));
        if (ativo is bool a) q = q.Where(c => c.Ativo == a);
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await q.CountAsync(ct);
        var skip = (long)(page - 1) * pageSize;
        var items = skip >= total ? [] : await q.OrderBy(c => c.Ordem).ThenBy(c => c.Nome)
            .ThenBy(c => c.IdCategoriaChamado).Skip((int)skip).Take(pageSize).ToListAsync(ct);
        return Ok(new PagedResult<CategoriaChamado> { Items = items, Page = page, PageSize = pageSize, TotalCount = total });
    }

    [HttpGet("{idCategoriaChamado:uint}")]
    public async Task<IActionResult> Obter(uint idCategoriaChamado, CancellationToken ct) =>
        await db.CategoriaChamado.AsNoTracking().SingleOrDefaultAsync(c => c.IdCategoriaChamado == idCategoriaChamado, ct) is { } item
            ? Ok(item) : NotFound();

    [HttpPost]
    public async Task<IActionResult> Incluir([FromBody] CategoriaChamadoRequest req, CancellationToken ct)
    {
        if (tenant.IdCondominio is not uint condominio) return Unauthorized();
        if (!TentarNome(req, out var nome)) return BadRequest(new { message = "Informe um nome com até 120 caracteres." });
        var item = new CategoriaChamado { IdCondominio = condominio, Nome = nome, Ordem = req.Ordem, Ativo = req.Ativo };
        db.CategoriaChamado.Add(item);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Obter), new { idCategoriaChamado = item.IdCategoriaChamado }, item);
    }

    [HttpPut("{idCategoriaChamado:uint}")]
    public async Task<IActionResult> Alterar(uint idCategoriaChamado, [FromBody] CategoriaChamadoRequest req, CancellationToken ct)
    {
        var item = await db.CategoriaChamado.SingleOrDefaultAsync(c => c.IdCategoriaChamado == idCategoriaChamado, ct);
        if (item is null) return NotFound();
        if (!TentarNome(req, out var nome)) return BadRequest(new { message = "Informe um nome com até 120 caracteres." });
        item.Nome = nome;
        item.Ordem = req.Ordem;
        item.Ativo = req.Ativo;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{idCategoriaChamado:uint}")]
    public async Task<IActionResult> Excluir(uint idCategoriaChamado, CancellationToken ct)
    {
        var item = await db.CategoriaChamado.SingleOrDefaultAsync(c => c.IdCategoriaChamado == idCategoriaChamado, ct);
        if (item is null) return NotFound();
        if (await db.Chamado.AnyAsync(c => c.IdCategoriaChamado == idCategoriaChamado, ct)) return EmUso();
        db.CategoriaChamado.Remove(item);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1451 }) { return EmUso(); }
        return NoContent();
    }

    private IActionResult EmUso() => Conflict(new { message = "A categoria está em uso. Desative-a para impedir novas aberturas." });

    private static bool TentarNome(CategoriaChamadoRequest req, out string nome)
    {
        nome = req.Nome?.Trim() ?? "";
        return nome.Length is > 0 and <= 120;
    }

    public sealed class CategoriaChamadoRequest
    {
        public string? Nome { get; set; }
        public ushort Ordem { get; set; }
        public bool Ativo { get; set; } = true;
    }
}
