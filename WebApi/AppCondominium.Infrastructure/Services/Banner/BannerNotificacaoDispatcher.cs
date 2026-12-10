using AppBannerEntity = AppCondominium.Domain.Entities.AppBanner;
using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Firebase;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Chamado;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Banner;

public sealed class BannerNotificacaoDispatcher(
    AppDbContext db,
    ICondominioContext tenant,
    IPreferenciaNotificacaoService preferencias,
    IArquivoStorage arquivos,
    IFcmMessagingClient fcm,
    ILogger<BannerNotificacaoDispatcher> logger)
{
    public async Task DispararPrimeiraVigenciaAsync(AppBannerEntity banner, CancellationToken ct)
    {
        if (banner.IdBanner is not uint idBanner || banner.IdCondominio is not uint condominio)
            return;
        if (!banner.NotificarPush && !banner.NotificarEmail)
            return;
        if (banner.PrimeiraVigenciaNotificacaoEm is not null)
            return;

        if (!AppBannerSegmentacao.TryParsear(
                banner.SegmentacaoAtiva, banner.PublicoAlvoPapeisJson, banner.PublicoAlvoPerfisJson,
                out var segmentacao, out _))
            return;

        var agora = DateTime.UtcNow;
        banner.PrimeiraVigenciaNotificacaoEm = agora;
        await db.SaveChangesAsync(ct);

        var titulo = AppBannerNotificacaoConteudo.ResolverTitulo(banner);
        var mensagemPush = AppBannerNotificacaoConteudo.ResolverMensagemCurta(banner);

        var hoje = PessoaVinculoAtivo.HojeUtc();
        var candidatos = await db.PessoaVinculo.AsNoTracking()
            .Where(v => v.IdCondominio == condominio && v.IdPessoa != null)
            .Select(v => new { v.IdPessoa, v.CodigoPapelVinculo, v.IdPerfil, v.DataInicio, v.DataFim })
            .ToListAsync(ct);

        var elegiveis = candidatos
            .Where(v => PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje)
                && AppBannerSegmentacao.PessoaElegivel(segmentacao!, banner.SegmentacaoAtiva, v.CodigoPapelVinculo, v.IdPerfil))
            .GroupBy(v => v.IdPessoa!.Value)
            .Select(g => g.First())
            .ToList();

        var anterior = tenant.IdCondominio;
        tenant.SetCondominio(condominio);
        try
        {
            foreach (var dest in elegiveis)
            {
                var idPessoa = dest.IdPessoa!.Value;
                if (banner.NotificarEmail)
                    await EnfileirarEmailAsync(banner, idPessoa, ct);
                if (banner.NotificarPush)
                    await EnviarPushAsync(condominio, idBanner, idPessoa, titulo, mensagemPush, ct);
            }
        }
        finally
        {
            if (anterior is uint o) tenant.SetCondominio(o);
            else tenant.Clear();
        }

        logger.LogInformation(
            "Notificações de banner {IdBanner} no condomínio {IdCondominio}: {Qtd} destinatários elegíveis.",
            idBanner, condominio, elegiveis.Count);
    }

    private async Task EnfileirarEmailAsync(AppBannerEntity banner, uint idPessoa, CancellationToken ct)
    {
        if (banner.IdBanner is not uint idBanner)
            return;

        var chave = $"BANNER|{idBanner}|E|{idPessoa}";
        if (await db.EmailQueues.AnyAsync(q => q.ChaveIdempotencia == chave, ct))
            return;

        var email = await ChamadoNotificacaoEntregaService.ObterEmailAsync(db, idPessoa, ct);
        if (string.IsNullOrWhiteSpace(email))
            return;

        if (!await preferencias.CanalAtivoAsync(idPessoa, AppBannerNotificacao.CodigoEvento,
                NotificacaoCanal.Email, ct))
            return;

        var (html, _, assunto) = await BannerEmailComposer.ComporAsync(db, arquivos, banner, idPessoa, ct);

        db.EmailQueues.Add(new EmailQueue
        {
            Destinatario = email,
            Assunto = assunto,
            Corpo = html,
            CorpoHtml = true,
            Status = EmailQueueStatus.Pendente,
            ChaveIdempotencia = chave,
            DataCriacao = DateTime.UtcNow
        });
        await db.SaveChangesAsync(ct);
    }

    private async Task EnviarPushAsync(
        uint idCondominio, uint idBanner, uint idPessoa, string titulo, string mensagem, CancellationToken ct)
    {
        if (!await preferencias.CanalAtivoAsync(idPessoa, AppBannerNotificacao.CodigoEvento,
                NotificacaoCanal.Push, ct))
            return;

        var dispositivos = await db.PessoaDispositivoPush.AsNoTracking()
            .Where(d => d.IdPessoa == idPessoa && d.Situacao == PessoaDispositivoPushSituacao.Ativo)
            .Select(d => d.FcmToken)
            .Where(t => t != "")
            .ToListAsync(ct);

        foreach (var token in dispositivos)
        {
            try
            {
                await fcm.EnviarBannerAsync(new FcmBannerNotificationRequest(
                    token,
                    AppBannerNotificacao.CodigoEvento,
                    idCondominio,
                    idBanner,
                    titulo,
                    mensagem), ct);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Falha push banner {IdBanner} pessoa {IdPessoa}", idBanner, idPessoa);
            }
        }
    }
}