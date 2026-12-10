using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Chamado;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Banner;

public sealed class BannerEmailEnvioPreValidador(
    AppDbContext db,
    ICondominioContext tenant,
    IPreferenciaNotificacaoService preferencias,
    IArquivoStorage arquivos) : IEmailEnvioPreValidador
{
    private static readonly EmailEnvioPreValidacaoResultado Permitir = new(EmailEnvioPreValidacaoAcao.Permitir, null);
    private static readonly EmailEnvioPreValidacaoResultado Cancelar = new(EmailEnvioPreValidacaoAcao.Cancelar,
        "Destinatário não está mais autorizado a receber a notificação do banner.");

    public async Task<EmailEnvioPreValidacaoResultado> ValidarAsync(EmailQueue item, CancellationToken ct)
    {
        if (item.ChaveIdempotencia?.StartsWith("BANNER|", StringComparison.Ordinal) != true)
            return Permitir;

        var partes = item.ChaveIdempotencia.Split('|');
        if (partes.Length < 4 || !uint.TryParse(partes[1], out var idBanner) || !uint.TryParse(partes[3], out var idPessoa))
            return Cancelar;

        var banner = await db.AppBanner.IgnoreQueryFilters().AsNoTracking()
            .SingleOrDefaultAsync(b => b.IdBanner == idBanner, ct);
        if (banner?.IdCondominio is not uint condominio)
            return Cancelar;

        var agora = DateTime.UtcNow;
        if (banner.Situacao != AppBannerSituacao.Vigente || banner.DataInicio > agora
            || (banner.DataFim is DateTime fim && fim <= agora))
            return Cancelar;

        var anterior = tenant.IdCondominio;
        tenant.SetCondominio(condominio);
        try
        {
            var emailAtual = await ChamadoNotificacaoEntregaService.ObterEmailAsync(db, idPessoa, ct);
            if (emailAtual is null
                || !string.Equals(item.Destinatario, emailAtual, StringComparison.OrdinalIgnoreCase)
                || !await preferencias.CanalAtivoAsync(idPessoa, AppBannerNotificacao.CodigoEvento,
                    NotificacaoCanal.Email, ct))
                return Cancelar;

            if (!AppBannerSegmentacao.TryParsear(
                    banner.SegmentacaoAtiva, banner.PublicoAlvoPapeisJson, banner.PublicoAlvoPerfisJson,
                    out var seg, out _))
                return Cancelar;

            var vinculo = await db.PessoaVinculo.AsNoTracking()
                .Where(v => v.IdCondominio == condominio && v.IdPessoa == idPessoa)
                .Select(v => new { v.CodigoPapelVinculo, v.IdPerfil })
                .FirstOrDefaultAsync(ct);

            if (!AppBannerSegmentacao.PessoaElegivel(
                    seg!, banner.SegmentacaoAtiva, vinculo?.CodigoPapelVinculo, vinculo?.IdPerfil))
                return Cancelar;

            if (BannerEmailFilaConteudo.DeveRecompor(item))
            {
                await BannerEmailFilaConteudo.RecomporAsync(
                    db, arquivos, item, banner, idPessoa, emailAtual!, ct);
                await db.SaveChangesAsync(ct);
            }

            return Permitir;
        }
        finally
        {
            if (anterior is uint o) tenant.SetCondominio(o);
            else tenant.Clear();
        }
    }
}