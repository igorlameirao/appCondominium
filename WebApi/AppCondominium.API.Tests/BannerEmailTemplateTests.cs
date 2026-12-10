using AppCondominium.Application.Banners;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Services.Banner;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class BannerEmailTemplateTests
{
    [Fact]
    public void Montar_gera_html_institucional_com_banner_e_descricao()
    {
        var banner = new AppBanner
        {
            Titulo = "Papai Noel",
            Subtitulo = "Chegada às 12h",
            CodigoCategoria = 4,
            Formato = AppBannerFormato.ModeloPronto,
            EstiloVisual = AppBannerEstiloVisual.Classico,
            CorDestaque = "#0E7490",
            RotuloAcao = "Saiba mais",
            TipoDestino = AppBannerTipoDestino.Detalhes,
            DescricaoCompleta =
                "Com distribuição de brindes, o Papai Noel chegará as 12h de <strong><em>Helicóptero</em></strong>",
        };

        var (html, texto, assunto) = BannerEmailTemplate.Montar(
            "Maria", "Residencial Verde", banner, imagemDataUri: null);

        Assert.Contains("<!DOCTYPE html>", html, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Olá, <strong>Maria</strong>", html, StringComparison.Ordinal);
        Assert.Contains("Residencial Verde", html, StringComparison.Ordinal);
        Assert.Contains("Papai Noel", html, StringComparison.Ordinal);
        Assert.Contains("distribuição de brindes", html, StringComparison.Ordinal);
        Assert.Contains("<strong><em>Helicóptero</em></strong>", html, StringComparison.Ordinal);
        Assert.Contains("Minha Conta", html, StringComparison.Ordinal);
        Assert.Contains("Novo destaque — Papai Noel", assunto, StringComparison.Ordinal);
        Assert.Contains("Helicóptero", texto, StringComparison.Ordinal);
        Assert.Contains("Chegada às 12h", texto, StringComparison.Ordinal);
    }
}