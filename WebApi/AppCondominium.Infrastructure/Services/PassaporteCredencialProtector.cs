using System.Security.Cryptography;
using System.Text;
using AppCondominium.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace AppCondominium.Infrastructure.Services;

/// <summary>Credencial de passaporte em repouso (AES-256-GCM). Hash permanece para validação na portaria.</summary>
public sealed class PassaporteCredencialProtector : IPassaporteCredencialProtector
{
    public const string PayloadPrefix = "enc-pass-v1.";
    private const int NonceSize = 12;
    private const int TagSize = 16;
    private const string AesKeySalt = "AppCondominium.PassaporteCredencial.v1|";

    private readonly IConfiguration _configuration;

    public PassaporteCredencialProtector(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public string Protect(string plainCredencial)
    {
        if (string.IsNullOrWhiteSpace(plainCredencial))
            throw new ArgumentException("Credencial do passaporte não pode ser vazia.", nameof(plainCredencial));

        var key = DeriveAesKey(ResolvePrimaryKeyMaterial());
        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var plaintext = Encoding.UTF8.GetBytes(plainCredencial.Trim());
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

    public string Unprotect(string protectedPayload)
    {
        if (string.IsNullOrWhiteSpace(protectedPayload))
            throw new CryptographicException("Payload de credencial ausente.");

        if (!protectedPayload.StartsWith(PayloadPrefix, StringComparison.Ordinal))
            throw new CryptographicException("Formato de credencial criptografada inválido.");

        CryptographicException? last = null;
        foreach (var material in EnumerateKeyMaterials())
        {
            try
            {
                return UnprotectV1(protectedPayload, DeriveAesKey(material));
            }
            catch (CryptographicException ex)
            {
                last = ex;
            }
        }

        throw last ?? new CryptographicException(
            "Não foi possível descriptografar a credencial. Configure Passaporte:ProtectionKey estável.");
    }

    private static string UnprotectV1(string protectedPayload, byte[] key)
    {
        var b64 = protectedPayload[PayloadPrefix.Length..];
        var packed = Convert.FromBase64String(b64);
        if (packed.Length < NonceSize + TagSize + 1)
            throw new CryptographicException("Payload de credencial inválido.");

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
        var protectionKey = _configuration["Passaporte:ProtectionKey"]?.Trim();
        if (!string.IsNullOrEmpty(protectionKey))
            return protectionKey;

        var jwt = _configuration["Jwt:Key"]?.Trim();
        if (!string.IsNullOrEmpty(jwt))
            return jwt;

        throw new InvalidOperationException(
            "Passaporte:ProtectionKey ou Jwt:Key ausente — não é possível proteger credenciais de passaporte.");
    }

    private IEnumerable<string> EnumerateKeyMaterials()
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var candidate in new[]
                 {
                     _configuration["Passaporte:ProtectionKey"],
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