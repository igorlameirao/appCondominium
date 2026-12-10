using AppCondominium.Application.Banners;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class AppBannerHtmlSanitizerTests
{
    [Fact]
    public void Sanitizar_preserva_texto_portugues_com_negrito_e_italico()
    {
        const string entrada =
            "Com distribuição de brindes, o Papai Noel chegará as 12h de <strong><em>Helicóptero</em></strong>";
        var saida = AppBannerHtmlSanitizer.Sanitizar(entrada);
        Assert.NotNull(saida);
        Assert.Contains("distribuição de brindes", saida);
        Assert.Contains("Papai Noel chegará as 12h de", saida);
        Assert.Contains("<strong><em>Helicóptero</em></strong>", saida);
        Assert.DoesNotContain("Comção", saida);
    }

    [Fact]
    public void Sanitizar_remove_atributos_em_tags_permitidas()
    {
        const string entrada = "<p onclick=\"x\">Ok</p>";
        var saida = AppBannerHtmlSanitizer.Sanitizar(entrada);
        Assert.Equal("<p>Ok</p>", saida);
    }
}