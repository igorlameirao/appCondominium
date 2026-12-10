using System.Text.RegularExpressions;

namespace AppCondominium.Application.Banners;

/// <summary>HTML simples: negrito, itálico, parágrafos e listas — sem atributos.</summary>
public static class AppBannerHtmlSanitizer
{
    private static readonly Regex TagNaoPermitida = new(
        @"</?(?!p\b|br\b|strong\b|b\b|em\b|i\b|ul\b|ol\b|li\b)[a-zA-Z][^>]*>",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex TagPermitidaComAtributos = new(
        @"<(p|strong|b|em|i|ul|ol|li)(\s[^>]*)?>",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex BrTag = new(@"<br\s*/?>", RegexOptions.Compiled | RegexOptions.IgnoreCase);

    public static string? Sanitizar(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
            return null;
        var texto = html.Trim();
        texto = TagNaoPermitida.Replace(texto, string.Empty);
        texto = TagPermitidaComAtributos.Replace(
            texto,
            static m => "<" + m.Groups[1].Value.ToLowerInvariant() + ">");
        texto = BrTag.Replace(texto, "<br>");
        return texto.Length == 0 ? null : texto;
    }
}