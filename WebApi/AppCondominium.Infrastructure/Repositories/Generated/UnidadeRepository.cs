using Microsoft.EntityFrameworkCore;
using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;

namespace AppCondominium.Infrastructure.Repositories.Generated;

public class UnidadeRepository
{
    private readonly AppDbContext _ctx;
    private readonly ICondominioContext _condominio;

    public UnidadeRepository(AppDbContext ctx, ICondominioContext condominio)
    {
        _ctx = ctx;
        _condominio = condominio;
    }

    private IQueryable<Unidade> BaseQuery() => _ctx.Set<Unidade>();

    private IQueryable<Unidade> ApplyCondominioFilter(IQueryable<Unidade> query)
    {
        var tenantId = _condominio.RequireTenantId();
        query = query.Where(e => e.IdCondominio == tenantId);
        return query;
    }

    public async Task<PagedResult<UnidadeConsultaDto>> GetPagedAsync(int page, int pageSize, string? filter, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();

        var query =
            from u in _ctx.Unidade.AsNoTracking()
            where u.IdCondominio == tenantId
            join b in _ctx.Bloco.AsNoTracking() on u.IdBloco equals b.IdBloco into bj
            from b in bj.DefaultIfEmpty()
            select new { u, BlocoDescricao = b != null ? b.Descricao : null };

        var total = await query.CountAsync(ct);
        var pageRows = await query
            .OrderBy(x => x.BlocoDescricao ?? string.Empty)
            .ThenBy(x => x.u.Numero ?? uint.MaxValue)
            .ThenBy(x => x.u.IdUnidade)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = MapearConsultaComExibicao(pageRows.Select(x => (x.u, x.BlocoDescricao)).ToList());
        return new PagedResult<UnidadeConsultaDto> { Items = items, TotalCount = total, Page = page, PageSize = pageSize };
    }

    public async Task<UnidadeConsultaDto?> GetConsultaByIdAsync(uint? idUnidade, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();

        var row = await (
            from u in _ctx.Unidade.AsNoTracking()
            where u.IdCondominio == tenantId && u.IdUnidade == idUnidade
            join b in _ctx.Bloco.AsNoTracking() on u.IdBloco equals b.IdBloco into bj
            from b in bj.DefaultIfEmpty()
            select new { u, BlocoDescricao = b != null ? b.Descricao : null })
            .FirstOrDefaultAsync(ct);

        if (row == null)
            return null;

        var items = MapearConsultaComExibicao(new List<(Unidade u, string? BlocoDescricao)> { (row.u, row.BlocoDescricao) });
        return items[0];
    }

    public async Task<Unidade?> GetByIdAsync(uint? idUnidade, CancellationToken ct = default)
    {
        var q = ApplyCondominioFilter(BaseQuery());
        return await q.FirstOrDefaultAsync(e => e.IdUnidade == idUnidade, ct);
    }

    private static List<UnidadeConsultaDto> MapearConsultaComExibicao(IReadOnlyList<(Unidade u, string? BlocoDescricao)> rows)
    {
        var dtos = rows.Select(x => new UnidadeConsultaDto
        {
            IdUnidade = x.u.IdUnidade,
            IdCondominio = x.u.IdCondominio,
            IdBloco = x.u.IdBloco,
            Numero = x.u.Numero,
            IdTipoUnidade = x.u.IdTipoUnidade,
            IdHidrometro = x.u.IdHidrometro,
        }).ToList();

        var blocoPorId = rows
            .Where(x => x.u.IdBloco != null)
            .GroupBy(x => x.u.IdBloco!.Value)
            .ToDictionary(g => g.Key, g => g.First().BlocoDescricao);

        UnidadeExibicao.PreencherDescricoesExibicao(dtos, blocoPorId);
        return dtos;
    }

    public async Task<Unidade> AddAsync(Unidade entity, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();
        entity.IdCondominio = tenantId;

        await _ctx.Set<Unidade>().AddAsync(entity, ct);
        await _ctx.SaveChangesAsync(ct);
        return entity;
    }

    public async Task UpdateAsync(Unidade entity, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();
        entity.IdCondominio = tenantId;
        _ctx.Set<Unidade>().Update(entity);
        await _ctx.SaveChangesAsync(ct);
    }

    public async Task<bool> DeleteAsync(uint? idUnidade, CancellationToken ct = default)
    {
        var e = await GetByIdAsync(idUnidade, ct);
        if (e == null) return false;
        _ctx.Set<Unidade>().Remove(e);
        await _ctx.SaveChangesAsync(ct);
        return true;
    }
}
