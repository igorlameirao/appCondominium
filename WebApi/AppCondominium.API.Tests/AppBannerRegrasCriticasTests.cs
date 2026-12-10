using Xunit;
using AppCondominium.Application.Banners;
using AppCondominium.Domain.Banners;

namespace AppCondominium.API.Tests;

/// <summary>Regras críticas do módulo Banners (in-memory, sem RDS).</summary>
public sealed class AppBannerRegrasCriticasTests
{
    [Fact]
    public void Segmentacao_Inativa_SempreElegivel()
    {
        AppBannerSegmentacao.TryParsear(false, null, null, out var seg, out var erro);
        Assert.Null(erro);
        Assert.True(AppBannerSegmentacao.PessoaElegivel(seg!, false, null, null));
        Assert.True(AppBannerSegmentacao.PessoaElegivel(seg!, false, 99, 88));
    }

    [Fact]
    public void Segmentacao_PapelEPerfil_IntersecaoFechada()
    {
        const string papeis = "[1,2]";
        const string perfis = "[10]";
        Assert.True(AppBannerSegmentacao.TryParsear(true, papeis, perfis, out var seg, out _));

        Assert.True(AppBannerSegmentacao.PessoaElegivel(seg!, true, 1, 10));
        Assert.False(AppBannerSegmentacao.PessoaElegivel(seg!, true, 3, 10));
        Assert.False(AppBannerSegmentacao.PessoaElegivel(seg!, true, 1, 11));
    }

    [Fact]
    public void Segmentacao_SomentePapeis_IgnoraPerfilAusente()
    {
        Assert.True(AppBannerSegmentacao.TryParsear(true, "[5]", "[]", out var seg, out _));
        Assert.True(AppBannerSegmentacao.PessoaElegivel(seg!, true, 5, null));
        Assert.False(AppBannerSegmentacao.PessoaElegivel(seg!, true, 4, 1));
    }

    [Fact]
    public void Segmentacao_JsonInvalido_FalhaFechada()
    {
        Assert.False(AppBannerSegmentacao.TryParsear(true, "not-json", "[]", out _, out var erro));
        Assert.Contains("inválido", erro!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void HtmlSanitizer_RemoveScriptEAtributos()
    {
        var entrada = "<p onclick=\"x\">Texto <strong>negrito</strong><script>alert(1)</script></p>";
        var saida = AppBannerHtmlSanitizer.Sanitizar(entrada);
        Assert.NotNull(saida);
        Assert.Contains("<strong>negrito</strong>", saida);
        Assert.DoesNotContain("script", saida, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("onclick", saida, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void LimiteVigencia_NaoContaInativoOuArquivado()
    {
        Assert.False(AppBannerLimiteVigencia.ContaParaLimite(AppBannerSituacao.Inativo));
        Assert.False(AppBannerLimiteVigencia.ContaParaLimite(AppBannerSituacao.Arquivado));
        Assert.True(AppBannerLimiteVigencia.ContaParaLimite(AppBannerSituacao.Vigente));
        Assert.True(AppBannerLimiteVigencia.ContaParaLimite(AppBannerSituacao.Agendado));
    }
}