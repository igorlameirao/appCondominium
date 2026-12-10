using System.Net;
using System.Text;
using AppBannerEntity = AppCondominium.Domain.Entities.AppBanner;
using AppCondominium.Application.Banners;
using AppCondominium.Domain.Banners;
using AppCondominium.Infrastructure.Services.Email;

namespace AppCondominium.Infrastructure.Services.Banner;

/// <summary>E-mail institucional de novo destaque — layout transacional + card fiel ao carrossel.</summary>
internal static class BannerEmailTemplate
{
    private const string AvisoPreferenciasHtml =
        "Você recebeu este e-mail porque optou por notificações de <strong>destaques do aplicativo</strong>. " +
        "Ajuste suas preferências em <strong>Minha Conta → Notificações</strong> no AppCondominium.";

    private const string AvisoPreferenciasTexto =
        "Ajuste suas preferências em Minha Conta → Notificações (destaques do aplicativo) no AppCondominium.";

    public static (string Html, string Texto, string Assunto) Montar(
        string nomeDestinatario,
        string nomeCondominio,
        AppBannerEntity banner,
        string? imagemDataUri)
    {
        var tituloBanner = banner.Titulo.Trim();
        var assunto = $"Novo destaque — {tituloBanner} — {nomeCondominio.Trim()} — {TransactionalEmailLayout.NomeProduto}";

        var nomeEsc = WebUtility.HtmlEncode(nomeDestinatario.Trim());
        var condoEsc = WebUtility.HtmlEncode(nomeCondominio.Trim());
        var categoria = WebUtility.HtmlEncode(AppBannerCategoriaRotulos.Resolver(banner.CodigoCategoria));

        var corpoIntro = $"""
            <p style="margin:0 0 12px;">Olá, <strong>{nomeEsc}</strong>.</p>
            <p style="margin:0 0 16px;">Confira o novo destaque publicado no aplicativo do condomínio <strong>{condoEsc}</strong>:</p>
            """;

        var card = MontarCardBanner(banner, categoria, imagemDataUri);
        var descricaoHtml = MontarDescricao(banner.DescricaoCompleta);

        var corpo = corpoIntro + card + descricaoHtml;

        var html = TransactionalEmailLayout.MontarHtml(new TransactionalEmailLayout.Conteudo
        {
            Titulo = "Novo destaque no aplicativo",
            CorpoHtml = corpo,
            BlocoInformativoHtml = $"Condomínio: <strong>{condoEsc}</strong>",
            AvisoSegurancaHtml = AvisoPreferenciasHtml,
            IconeDestaque = "&#11088;",
            LogoUrl = TransactionalEmailLayout.LogoPadraoHttps,
        });

        var texto = MontarTextoPlano(nomeDestinatario, nomeCondominio, banner);
        return (html, texto, assunto);
    }

    private static string MontarDescricao(string? htmlBruto)
    {
        var html = AppBannerHtmlSanitizer.Sanitizar(htmlBruto);
        if (string.IsNullOrWhiteSpace(html))
            return string.Empty;

        return $"""
            <div style="margin:20px 0 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#334155;">
              {html}
            </div>
            """;
    }

    private static string MontarCardBanner(AppBannerEntity banner, string categoriaEsc, string? imagemDataUri)
    {
        if (banner.Formato == AppBannerFormato.ArteCompleta && !string.IsNullOrEmpty(imagemDataUri))
        {
            return $"""
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
                  <tr>
                    <td>
                      <img src="{imagemDataUri}" alt="" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:0;"/>
                    </td>
                  </tr>
                </table>
                """;
        }

        var accent = ResolverCor(banner.CorDestaque);
        var estilo = banner.EstiloVisual;
        var titulo = WebUtility.HtmlEncode(banner.Titulo.Trim());
        var subtitulo = string.IsNullOrWhiteSpace(banner.Subtitulo)
            ? string.Empty
            : WebUtility.HtmlEncode(banner.Subtitulo.Trim());
        var rotulo = ResolverRotuloAcao(banner);

        string outerStyle;
        string textColor;
        string catColor;
        string catBg;
        string faixaClassico;
        switch (estilo)
        {
            case AppBannerEstiloVisual.Classico:
                outerStyle = $"background-color:{accent};border-radius:12px;";
                textColor = "#f8fafc";
                catColor = "#ffffff";
                catBg = "rgba(255,255,255,0.2)";
                faixaClassico =
                    "<td width=\"3\" style=\"width:3px;background-color:rgba(255,255,255,0.35);font-size:0;line-height:0;\">&nbsp;</td>";
                break;
            case AppBannerEstiloVisual.Moderno:
                outerStyle = $"background-color:{accent};border-radius:12px;";
                textColor = "#ffffff";
                catColor = "#ffffff";
                catBg = "rgba(255,255,255,0.18)";
                faixaClassico = string.Empty;
                break;
            default:
                outerStyle = "background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;";
                textColor = "#0f172a";
                catColor = accent;
                catBg = ColorMixClaro(accent);
                faixaClassico = string.Empty;
                break;
        }

        var lado = string.IsNullOrEmpty(imagemDataUri)
            ? string.Empty
            : $"""
              <td width="148" style="width:27%;max-width:148px;vertical-align:stretch;padding:0;background-color:#e2e8f0;">
                <img src="{imagemDataUri}" alt="" width="148" height="120" style="display:block;width:100%;height:120px;object-fit:cover;border:0;"/>
              </td>
              """;

        var subBloco = string.IsNullOrEmpty(subtitulo)
            ? string.Empty
            : $"""<p style="margin:4px 0 0;font-size:11px;line-height:1.35;color:{textColor};opacity:0.9;">{subtitulo}</p>""";

        var acaoBloco = string.IsNullOrEmpty(rotulo)
            ? string.Empty
            : estilo == AppBannerEstiloVisual.Moderno
                ? $"""
                  <p style="margin:6px 0 0;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#ffffff;color:{accent};font-size:10px;font-weight:700;">{WebUtility.HtmlEncode(rotulo)}</span>
                  </p>
                  """
                : $"""
                  <p style="margin:6px 0 0;font-size:10px;font-weight:700;color:{(estilo == AppBannerEstiloVisual.Classico ? "#e0f2fe" : "#2563eb")};">{WebUtility.HtmlEncode(rotulo)} &#8250;</p>
                  """;

        return $"""
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="{outerStyle}">
              <tr>
                {faixaClassico}
                <td style="padding:10px 12px;vertical-align:middle;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
                  <span style="display:inline-block;font-size:9px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:{catColor};background:{catBg};border-radius:6px;padding:1px 5px;">{categoriaEsc}</span>
                  <p style="margin:4px 0 0;font-size:13px;font-weight:800;line-height:1.2;color:{textColor};">{titulo}</p>
                  {subBloco}
                  {acaoBloco}
                </td>
                {lado}
              </tr>
            </table>
            """;
    }

    private static string ResolverRotuloAcao(AppBannerEntity banner)
    {
        var rotulo = banner.RotuloAcao?.Trim();
        if (!string.IsNullOrEmpty(rotulo))
            return rotulo;
        return banner.TipoDestino switch
        {
            AppBannerTipoDestino.Detalhes => "Ver detalhes",
            AppBannerTipoDestino.AmpliarImagem => "Ampliar imagem",
            AppBannerTipoDestino.LinkExterno => "Abrir link",
            AppBannerTipoDestino.RotaInterna => "Continuar",
            _ => string.Empty,
        };
    }

    private static string MontarTextoPlano(string nomeDestinatario, string nomeCondominio, AppBannerEntity banner)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Olá, {nomeDestinatario.Trim()}.");
        sb.AppendLine();
        sb.AppendLine($"Novo destaque — {TransactionalEmailLayout.NomeProduto}");
        sb.AppendLine($"Condomínio: {nomeCondominio.Trim()}");
        sb.AppendLine();
        sb.AppendLine($"{AppBannerCategoriaRotulos.Resolver(banner.CodigoCategoria)}");
        sb.AppendLine(banner.Titulo.Trim());
        if (!string.IsNullOrWhiteSpace(banner.Subtitulo))
            sb.AppendLine(banner.Subtitulo.Trim());
        sb.AppendLine();
        var desc = AppBannerHtmlSanitizer.Sanitizar(banner.DescricaoCompleta);
        if (!string.IsNullOrWhiteSpace(desc))
        {
            sb.AppendLine(AppBannerNotificacaoConteudo.HtmlParaTextoPlano(desc));
            sb.AppendLine();
        }
        sb.AppendLine(AvisoPreferenciasTexto);
        sb.AppendLine();
        sb.AppendLine($"{TransactionalEmailLayout.NomeProduto} — mensagem automática.");
        return sb.ToString().TrimEnd();
    }

    private static string ResolverCor(string? hex)
    {
        var raw = (hex ?? "").Trim();
        if (string.IsNullOrEmpty(raw))
            return "#0E7490";
        if (!raw.StartsWith('#'))
            raw = "#" + raw;
        return raw.Length is 7 or 9 ? raw : "#0E7490";
    }

    private static string ColorMixClaro(string accentHex)
    {
        return accentHex.StartsWith('#') ? $"{accentHex}24" : "#0e749024";
    }
}