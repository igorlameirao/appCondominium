using AppCondominium.Application.Banners;
using AppCondominium.Application.Sync;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Sync;

public sealed class BannerAppSyncAudienceResolver(AppDbContext db) : IBannerAppSyncAudienceResolver
{
    public async Task<HashSet<uint>> ResolverPessoasElegiveisAsync(uint idCondominio, CancellationToken ct = default)
    {
        var agora = DateTime.UtcNow;
        var hoje = PessoaVinculoAtivo.HojeUtc();

        var banners = await db.AppBanner.IgnoreQueryFilters().AsNoTracking()
            .Where(b => b.IdCondominio == idCondominio
                && (b.Situacao == AppBannerSituacao.Vigente || b.Situacao == AppBannerSituacao.Agendado)
                && b.DataInicio <= agora
                && (b.DataFim == null || b.DataFim > agora))
            .ToListAsync(ct);

        if (banners.Count == 0)
            return [];

        var candidatos = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .Where(v => v.IdCondominio == idCondominio && v.IdPessoa != null)
            .Select(v => new { v.IdPessoa, v.CodigoPapelVinculo, v.IdPerfil, v.DataInicio, v.DataFim })
            .ToListAsync(ct);

        var elegiveis = new HashSet<uint>();
        foreach (var v in candidatos)
        {
            if (!PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje))
                continue;
            if (v.IdPessoa is not uint idPessoa)
                continue;

            foreach (var banner in banners)
            {
                if (!AppBannerSegmentacao.TryParsear(
                        banner.SegmentacaoAtiva, banner.PublicoAlvoPapeisJson, banner.PublicoAlvoPerfisJson,
                        out var seg, out _))
                    continue;

                if (AppBannerSegmentacao.PessoaElegivel(
                        seg!, banner.SegmentacaoAtiva, v.CodigoPapelVinculo, v.IdPerfil))
                {
                    elegiveis.Add(idPessoa);
                    break;
                }
            }
        }

        return elegiveis;
    }
}