using System.Security.Cryptography;
using System.Text;

namespace AppCondominium.Application.Banners;

/// <summary>
/// Identidade estável do objeto versionado no armazenamento (último segmento GUID do radical S3).</summary>
public static class AppBannerMidiaObjectId
{
    public static string? FromChaveArmazenamento(string? chaveRadical)
    {
        if (string.IsNullOrWhiteSpace(chaveRadical))
            return null;

        var normalizada = chaveRadical.Trim().TrimEnd('/');
        var ultimo = normalizada.Split('/', StringSplitOptions.RemoveEmptyEntries).LastOrDefault();
        if (string.IsNullOrEmpty(ultimo))
            return null;

        if (Guid.TryParse(ultimo, out var guid))
            return guid.ToString("D").ToLowerInvariant();

        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(normalizada));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}