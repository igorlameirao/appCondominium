using AppCondominium.Infrastructure.Services.Banner;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class AppBannerCampoJsonTests
{
    [Fact]
    public void ParaColunaJson_encapsula_url_como_json_string()
    {
        var gravado = AppBannerCampoJson.ParaColunaJson("https://example.com/x");
        Assert.Equal("\"https://example.com/x\"", gravado);
        Assert.Equal("https://example.com/x", AppBannerCampoJson.ParaLeituraApi(gravado));
    }

    [Fact]
    public void ParaColunaJson_mantém_array_json()
    {
        Assert.Equal("[]", AppBannerCampoJson.ParaColunaJson("[]"));
    }

    [Fact]
    public void ParaColunaJson_mantém_objeto_enquadramento()
    {
        const string json = """{"lateral":{"x":0}}""";
        Assert.Equal(json, AppBannerCampoJson.ParaColunaJson(json));
    }
}