using System.Text.RegularExpressions;
using AppBannerEntity = AppCondominium.Domain.Entities.AppBanner;

namespace AppCondominium.Application.Banners;

/// <summary>Composição automática de título e corpo das notificações de banner (campos personalizados opcionais no banco).</summary>
public static class AppBannerNotificacaoConteudo
{
    public const string MensagemInstitucionalSemSubtitulo =
        "Há um novo destaque publicado no aplicativo do condomínio.";

    private static readonly Regex HtmlTags = new("<[^>]+>", RegexOptions.Compiled);

    public static string ResolverTitulo(AppBannerEntity banner)
    {
        var custom = banner.NotificacaoTitulo?.Trim();
        if (!string.IsNullOrEmpty(custom))
            return custom;
        return banner.Titulo.Trim();
    }

    public static string ResolverMensagemCurta(AppBannerEntity banner)
    {
        var custom = banner.NotificacaoMensagem?.Trim();
        if (!string.IsNullOrEmpty(custom))
            return custom;

        var subtitulo = banner.Subtitulo?.Trim();
        return string.IsNullOrEmpty(subtitulo)
            ? MensagemInstitucionalSemSubtitulo
            : subtitulo;
    }

    /// <summary>E-mail em texto simples: mensagem curta + descrição completa sanitizada quando houver.</summary>
    public static string ResolverCorpoEmail(AppBannerEntity banner)
    {
        var baseMsg = ResolverMensagemCurta(banner);
        var html = AppBannerHtmlSanitizer.Sanitizar(banner.DescricaoCompleta);
        if (string.IsNullOrWhiteSpace(html))
            return baseMsg;

        var descricaoPlana = HtmlParaTextoPlano(html);
        if (string.IsNullOrWhiteSpace(descricaoPlana))
            return baseMsg;

        return baseMsg + "\n\n" + descricaoPlana.Trim();
    }

    public static string HtmlParaTextoPlano(string html)
    {
        var comQuebras = html
            .Replace("<br>", "\n", StringComparison.OrdinalIgnoreCase)
            .Replace("<br/>", "\n", StringComparison.OrdinalIgnoreCase)
            .Replace("<br />", "\n", StringComparison.OrdinalIgnoreCase)
            .Replace("</p>", "\n", StringComparison.OrdinalIgnoreCase)
            .Replace("</li>", "\n", StringComparison.OrdinalIgnoreCase);
        var semTags = HtmlTags.Replace(comQuebras, " ");
        return Regex.Replace(semTags, @"[ \t]+\n", "\n").Trim();
    }
}