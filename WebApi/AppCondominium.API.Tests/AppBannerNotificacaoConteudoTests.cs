using AppCondominium.Application.Banners;
using AppCondominium.Domain.Entities;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class AppBannerNotificacaoConteudoTests
{
    [Fact]
    public void Titulo_usa_banner_quando_personalizado_vazio()
    {
        var b = BannerBase();
        b.Titulo = "Oferta da piscina";
        b.NotificacaoTitulo = null;
        Assert.Equal("Oferta da piscina", AppBannerNotificacaoConteudo.ResolverTitulo(b));
    }

    [Fact]
    public void Titulo_respeita_personalizado_legado()
    {
        var b = BannerBase();
        b.Titulo = "A";
        b.NotificacaoTitulo = " Legado ";
        Assert.Equal("Legado", AppBannerNotificacaoConteudo.ResolverTitulo(b));
    }

    [Fact]
    public void Mensagem_institucional_sem_subtitulo()
    {
        var b = BannerBase();
        b.Subtitulo = null;
        b.NotificacaoMensagem = null;
        Assert.Equal(
            AppBannerNotificacaoConteudo.MensagemInstitucionalSemSubtitulo,
            AppBannerNotificacaoConteudo.ResolverMensagemCurta(b));
    }

    [Fact]
    public void Mensagem_usa_subtitulo_quando_presente()
    {
        var b = BannerBase();
        b.Subtitulo = "Sábado 10h";
        Assert.Equal("Sábado 10h", AppBannerNotificacaoConteudo.ResolverMensagemCurta(b));
    }

    [Fact]
    public void Email_inclui_descricao_sanitizada()
    {
        var b = BannerBase();
        b.Subtitulo = "Resumo";
        b.DescricaoCompleta = "<p>Texto <strong>forte</strong></p><script>x</script>";
        var corpo = AppBannerNotificacaoConteudo.ResolverCorpoEmail(b);
        Assert.StartsWith("Resumo", corpo);
        Assert.Contains("Texto", corpo);
        Assert.Contains("forte", corpo);
        Assert.DoesNotContain("script", corpo, StringComparison.OrdinalIgnoreCase);
    }

    private static AppBanner BannerBase() => new()
    {
        Titulo = "T",
        CodigoCategoria = 1,
        DataInicio = DateTime.UtcNow,
    };
}