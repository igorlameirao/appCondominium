using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Services.Banner;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class BannerEmailFilaConteudoTests
{
    [Fact]
    public void DeveRecompor_verdadeiro_para_fila_banner_pendente_mesmo_com_html_institucional()
    {
        var fila = new EmailQueue
        {
            ChaveIdempotencia = "BANNER|10|E|99",
            Status = EmailQueueStatus.Pendente,
            CorpoHtml = true,
            Corpo = "<!DOCTYPE html><html><body>Sem descrição antiga</body></html>",
        };

        Assert.True(BannerEmailFilaConteudo.DeveRecompor(fila));
    }

    [Fact]
    public void DeveRecompor_falso_quando_ja_enviado()
    {
        var fila = new EmailQueue
        {
            ChaveIdempotencia = "BANNER|10|E|99",
            Status = EmailQueueStatus.Enviado,
            CorpoHtml = true,
            Corpo = "<!DOCTYPE html>",
        };

        Assert.False(BannerEmailFilaConteudo.DeveRecompor(fila));
    }

    [Fact]
    public void DeveRecompor_falso_para_outros_eventos()
    {
        var fila = new EmailQueue
        {
            ChaveIdempotencia = "CHAM|1|E|2",
            Status = EmailQueueStatus.Pendente,
        };

        Assert.False(BannerEmailFilaConteudo.DeveRecompor(fila));
    }
}