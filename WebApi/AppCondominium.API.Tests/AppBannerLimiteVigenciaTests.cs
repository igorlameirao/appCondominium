using Xunit;
using AppCondominium.Application.Banners;
using AppCondominium.Domain.Banners;

namespace AppCondominium.API.Tests;

public sealed class AppBannerLimiteVigenciaTests
{
    [Fact]
    public void Pico_IntervalosAdjacentes_NaoSobrepostos()
    {
        var a = new IntervaloVigencia(new DateTime(2026, 1, 1), new DateTime(2026, 1, 8));
        var b = new IntervaloVigencia(new DateTime(2026, 1, 8), new DateTime(2026, 1, 15));
        var pico = AppBannerLimiteVigencia.PicoSimultaneidade([a], b);
        Assert.Equal(1, pico);
    }

    [Fact]
    public void Pico_Sobreposicao_Peak10()
    {
        var baseDate = new DateTime(2026, 6, 1);
        var existentes = Enumerable.Range(0, 9)
            .Select(i => new IntervaloVigencia(baseDate, baseDate.AddDays(30)))
            .ToList();
        var novo = new IntervaloVigencia(baseDate.AddDays(1), baseDate.AddDays(5));
        var pico = AppBannerLimiteVigencia.PicoSimultaneidade(existentes, novo);
        Assert.Equal(10, pico);
        Assert.True(pico > AppBannerLimites.MaxVigentesSimultaneos - 1);
    }

    [Fact]
    public void Segmentacao_Invalida_FalhaFechada()
    {
        var ok = AppBannerSegmentacao.TryParsear(true, "[]", "[]", out _, out var erro);
        Assert.False(ok);
        Assert.Contains("ao menos", erro!, StringComparison.OrdinalIgnoreCase);
    }
}