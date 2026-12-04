using System.Security.Cryptography;
using System.Text;
using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;

namespace AppCondominium.Infrastructure.Services;

/// <summary>Protege senhas SMTP (AES-GCM + fallback Data Protection).</summary>
public sealed class SmtpSecretProtector : ISmtpSecretProtector
{
    public const string PayloadPrefix = "enc-v2.";
    private const string DpPurpose = "AppCondominium.ConfiguracaoEmail.SmtpPassword.v1";
    private const int NonceSize = 12;
    private const int TagSize = 16;
    private const string AesKeySalt = "AppCondominium.Smtp.v2|";

    private readonly IDataProtector _dp;
    private readonly IConfiguration _configuration;

    public SmtpSecretProtector(IDataProtectionProvider provider, IConfiguration configuration)
    {
        _dp = provider.CreateProtector(DpPurpose);
        _configuration = configuration;
    }

    public string Protect(string plainText)
    {
        if (string.IsNullOrEmpty(plainText))
            throw new ArgumentException("Senha SMTP não pode ser vazia.", nameof(plainText));

        var key = DeriveAesKey(ResolvePrimaryKeyMaterial());
        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var plaintext = Encoding.UTF8.GetBytes(plainText);
        var ciphertext = new byte[plaintext.Length];
        var tag = new byte[TagSize];
        using (var aes = new AesGcm(key, TagSize))
            aes.Encrypt(nonce, plaintext, ciphertext, tag);

        var packed = new byte[NonceSize + ciphertext.Length + TagSize];
        Buffer.BlockCopy(nonce, 0, packed, 0, NonceSize);
        Buffer.BlockCopy(ciphertext, 0, packed, NonceSize, ciphertext.Length);
        Buffer.BlockCopy(tag, 0, packed, NonceSize + ciphertext.Length, TagSize);
        return PayloadPrefix + Convert.ToBase64String(packed);
    }

    public string Unprotect(string protectedText)
    {
        if (string.IsNullOrWhiteSpace(protectedText))
            return string.Empty;

        if (protectedText.StartsWith(PayloadPrefix, StringComparison.Ordinal))
            return UnprotectV2WithCandidates(protectedText);

        try
        {
            return _dp.Unprotect(protectedText);
        }
        catch (Exception ex)
        {
            throw new CryptographicException(
                "Falha ao descriptografar senha SMTP no formato legado (Data Protection). " +
                "Verifique DataProtection:KeysDirectory e Smtp:ProtectionKey.",
                ex);
        }
    }

    private string UnprotectV2WithCandidates(string protectedText)
    {
        CryptographicException? last = null;
        foreach (var material in EnumerateKeyMaterials())
        {
            try
            {
                return UnprotectV2(protectedText, DeriveAesKey(material));
            }
            catch (CryptographicException ex)
            {
                last = ex;
            }
        }

        throw last ?? new CryptographicException(
            "Não foi possível descriptografar a senha SMTP (enc-v2). Configure Smtp:ProtectionKey estável.");
    }

    private static string UnprotectV2(string protectedText, byte[] key)
    {
        var b64 = protectedText[PayloadPrefix.Length..];
        var packed = Convert.FromBase64String(b64);
        if (packed.Length < NonceSize + TagSize + 1)
            throw new CryptographicException("Payload SMTP inválido.");

        var nonce = packed.AsSpan(0, NonceSize);
        var tag = packed.AsSpan(packed.Length - TagSize, TagSize);
        var ciphertext = packed.AsSpan(NonceSize, packed.Length - NonceSize - TagSize);
        var plaintext = new byte[ciphertext.Length];
        using (var aes = new AesGcm(key, TagSize))
            aes.Decrypt(nonce, ciphertext, tag, plaintext);
        return Encoding.UTF8.GetString(plaintext);
    }

    private string ResolvePrimaryKeyMaterial()
    {
        var protectionKey = _configuration["Smtp:ProtectionKey"]?.Trim();
        if (!string.IsNullOrEmpty(protectionKey))
            return protectionKey;

        var jwt = _configuration["Jwt:Key"]?.Trim();
        if (!string.IsNullOrEmpty(jwt))
            return jwt;

        throw new InvalidOperationException(
            "Smtp:ProtectionKey ou Jwt:Key ausente — não é possível proteger a senha SMTP.");
    }

    private IEnumerable<string> EnumerateKeyMaterials()
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var candidate in new[]
                 {
                     _configuration["Smtp:ProtectionKey"],
                     _configuration["Jwt:Key"]
                 })
        {
            var trimmed = candidate?.Trim();
            if (string.IsNullOrEmpty(trimmed) || !seen.Add(trimmed))
                continue;
            yield return trimmed;
        }
    }

    private static byte[] DeriveAesKey(string secret) =>
        SHA256.HashData(Encoding.UTF8.GetBytes(AesKeySalt + secret));
}