using AppCondominium.Infrastructure.Services;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class SmtpSecretProtectorTests
{
    [Fact]
    public void RoundTrip_com_SmtpProtectionKey()
    {
        var protector = CriarProtector(new Dictionary<string, string?>
        {
            ["Smtp:ProtectionKey"] = "chave-smtp-estavel-32-caracteres-xx",
            ["Jwt:Key"] = "jwt-diferente-32-caracteres-minimo"
        });

        var encrypted = protector.Protect("senha-teste");
        Assert.StartsWith(SmtpSecretProtector.PayloadPrefix, encrypted);
        Assert.Equal("senha-teste", protector.Unprotect(encrypted));
    }

    [Fact]
    public void Unprotect_enc_v2_tenta_Jwt_quando_criptografado_sem_ProtectionKey()
    {
        var jwt = "jwt-unico-com-pelo-menos-32-chars";
        var legado = CriarProtector(new Dictionary<string, string?> { ["Jwt:Key"] = jwt });
        var encrypted = legado.Protect("smtp-secret");

        var comProtectionKey = CriarProtector(new Dictionary<string, string?>
        {
            ["Smtp:ProtectionKey"] = "nova-chave-smtp-diferente-do-jwt-xx",
            ["Jwt:Key"] = jwt
        });

        Assert.Equal("smtp-secret", comProtectionKey.Unprotect(encrypted));
    }

    private static SmtpSecretProtector CriarProtector(IReadOnlyDictionary<string, string?> values)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(values!).Build();
        var dp = new ServiceCollection()
            .AddDataProtection()
            .SetApplicationName("AppCondominium.Tests")
            .Services
            .BuildServiceProvider()
            .GetRequiredService<IDataProtectionProvider>();
        return new SmtpSecretProtector(dp, config);
    }
}