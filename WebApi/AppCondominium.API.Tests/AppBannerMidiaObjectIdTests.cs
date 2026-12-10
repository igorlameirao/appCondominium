using AppCondominium.Application.Banners;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class AppBannerMidiaObjectIdTests
{
    [Fact]
    public void Extrai_guid_do_radical_S3()
    {
        var id = Guid.Parse("a1b2c3d4-e5f6-7890-abcd-ef1234567890");
        var chave =
            $"app-condominium/dev/condominios/1/funcionalidades/Banner/9/lateral/{id:D}";
        var token = AppBannerMidiaObjectId.FromChaveArmazenamento(chave);
        Assert.Equal(id.ToString("D").ToLowerInvariant(), token);
    }
}