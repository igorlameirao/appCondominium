using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace AppCondominium.Domain.Encomendas;

public static partial class EncomendaPassaporteCredencialUtil
{
    private const string Prefixo = "AC-";

    [GeneratedRegex(@"^AC-\d{8}$", RegexOptions.CultureInvariant)]
    private static partial Regex FormatoCredencial();

    public static string GerarCredencial()
    {
        Span<byte> bytes = stackalloc byte[4];
        RandomNumberGenerator.Fill(bytes);
        var numero = BitConverter.ToUInt32(bytes) % 100_000_000u;
        return $"{Prefixo}{numero:D8}";
    }

    public static string NormalizarCredencial(string? entrada)
    {
        if (string.IsNullOrWhiteSpace(entrada))
            throw new InvalidOperationException("Credencial do passaporte é obrigatória.");
        var t = entrada.Trim().ToUpperInvariant();
        if (!FormatoCredencial().IsMatch(t))
            throw new InvalidOperationException("Credencial inválida. Use o formato AC-12345678.");
        return t;
    }

    public static string HashCredencial(string credencialCanonica)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(credencialCanonica));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public static string GerarTokenSessao()
    {
        Span<byte> bytes = stackalloc byte[32];
        RandomNumberGenerator.Fill(bytes);
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    public static string HashTokenSessao(string token) => HashCredencial(token);
}