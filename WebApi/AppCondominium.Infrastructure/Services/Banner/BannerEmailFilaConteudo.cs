using AppBannerEntity = AppCondominium.Domain.Entities.AppBanner;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;

namespace AppCondominium.Infrastructure.Services.Banner;

/// <summary>Recompõe e-mails de banner na fila com layout HTML institucional (inclui legado texto simples).</summary>
internal static class BannerEmailFilaConteudo
{
    /// <summary>Recompõe sempre antes do envio para refletir descrição e mídia atuais do banner na fila.</summary>
    internal static bool DeveRecompor(EmailQueue fila) =>
        fila.ChaveIdempotencia?.StartsWith("BANNER|", StringComparison.Ordinal) == true
        && fila.Status is EmailQueueStatus.Pendente or EmailQueueStatus.Erro;

    internal static async Task RecomporAsync(
        AppDbContext db,
        IArquivoStorage arquivos,
        EmailQueue fila,
        AppBannerEntity banner,
        uint idPessoa,
        string emailDestino,
        CancellationToken ct)
    {
        var (html, texto, assunto) = await BannerEmailComposer.ComporAsync(db, arquivos, banner, idPessoa, ct);
        fila.Destinatario = emailDestino;
        fila.Assunto = assunto;
        fila.Corpo = html;
        fila.CorpoHtml = true;
        _ = texto;
    }
}