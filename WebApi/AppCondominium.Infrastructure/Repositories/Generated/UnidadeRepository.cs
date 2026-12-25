using Microsoft.EntityFrameworkCore;
using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Veiculos;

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

        var query = ConsultaEnriquecida(tenantId);

        if (!string.IsNullOrWhiteSpace(filter) && filter.Trim().Length >= 3)
        {
            var termo = filter.Trim().ToLowerInvariant();
            query = query.Where(u =>
                (u.BlocoDescricao != null && u.BlocoDescricao.ToLower().Contains(termo))
                || (u.Numero != null && u.Numero.ToString()!.Contains(termo)));
        }

        var total = await query.CountAsync(ct);
        var pageRows = await query
            .OrderBy(x => x.BlocoDescricao ?? string.Empty)
            .ThenBy(x => x.Numero ?? uint.MaxValue)
            .ThenBy(x => x.IdUnidade)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        PreencherDescricaoExibicaoLote(pageRows);
        return new PagedResult<UnidadeConsultaDto> { Items = pageRows, TotalCount = total, Page = page, PageSize = pageSize };
    }

    public async Task<UnidadeConsultaDto?> GetConsultaByIdAsync(uint? idUnidade, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();

        var dto = await ConsultaEnriquecida(tenantId)
            .Where(x => x.IdUnidade == idUnidade)
            .FirstOrDefaultAsync(ct);

        if (dto == null)
            return null;

        PreencherDescricaoExibicaoLote(new List<UnidadeConsultaDto> { dto });
        return dto;
    }

    private IQueryable<UnidadeConsultaDto> ConsultaEnriquecida(uint tenantId) =>
        from u in _ctx.Unidade.AsNoTracking()
        where u.IdCondominio == tenantId
        join b in _ctx.Bloco.AsNoTracking() on u.IdBloco equals b.IdBloco into bj
        from b in bj.DefaultIfEmpty()
        join t in _ctx.TipoUnidade.AsNoTracking() on u.IdTipoUnidade equals t.IdTipoUnidade into tj
        from t in tj.DefaultIfEmpty()
        join h in _ctx.Hidrometro.AsNoTracking() on u.IdHidrometro equals h.IdHidrometro into hj
        from h in hj.DefaultIfEmpty()
        select new UnidadeConsultaDto
        {
            IdUnidade = u.IdUnidade,
            IdCondominio = u.IdCondominio,
            IdBloco = u.IdBloco,
            Numero = u.Numero,
            IdTipoUnidade = u.IdTipoUnidade,
            IdHidrometro = u.IdHidrometro,
            QuantidadeVagas = u.QuantidadeVagas,
            BlocoDescricao = b != null ? b.Descricao : null,
            TipoUnidadeDescricao = t != null ? t.Descricao : null,
            HidrometroIdentificacao = h != null ? h.NumeroSerie : null,
        };

    private static void PreencherDescricaoExibicaoLote(IList<UnidadeConsultaDto> items)
    {
        if (items.Count == 0)
            return;

        var blocoPorId = items
            .Where(d => d.IdBloco != null)
            .GroupBy(d => d.IdBloco!.Value)
            .ToDictionary(g => g.Key, g => g.First().BlocoDescricao);

        UnidadeExibicao.PreencherDescricoesExibicao(items, blocoPorId);
    }

    public async Task<Unidade?> GetByIdAsync(uint? idUnidade, CancellationToken ct = default)
    {
        var q = ApplyCondominioFilter(BaseQuery());
        return await q.FirstOrDefaultAsync(e => e.IdUnidade == idUnidade, ct);
    }

    public async Task<Unidade> AddAsync(Unidade entity, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();
        entity.IdCondominio = tenantId;
        await UnidadeGravacaoValidacao.GarantirAsync(_ctx, tenantId, entity, idUnidadeAtual: null, ct);

        await _ctx.Set<Unidade>().AddAsync(entity, ct);
        await _ctx.SaveChangesAsync(ct);
        return entity;
    }

    public async Task UpdateAsync(Unidade entity, CancellationToken ct = default)
    {
        var tenantId = _condominio.RequireTenantId();
        entity.IdCondominio = tenantId;
        await UnidadeGravacaoValidacao.GarantirAsync(_ctx, tenantId, entity, entity.IdUnidade, ct);

        await EfTransacaoCompativel.ExecutarAsync(_ctx, async () =>
        {
            if (entity.IdUnidade is uint idUnidade)
            {
                var atual = await _ctx.Unidade.AsNoTracking()
                    .FirstOrDefaultAsync(u => u.IdUnidade == idUnidade, ct);
                if (atual != null && atual.QuantidadeVagas != entity.QuantidadeVagas)
                {
                    await VagaUnidadeVinculoValidacao.GarantirQuantidadeUnidadeAsync(
                        _ctx, idUnidade, entity.QuantidadeVagas, ct);
                }
            }

            _ctx.Set<Unidade>().Update(entity);
            await _ctx.SaveChangesAsync(ct);
        }, ct);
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