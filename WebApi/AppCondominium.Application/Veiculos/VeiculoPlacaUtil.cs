using System.Text.RegularExpressions;

namespace AppCondominium.Application.Veiculos;

public static partial class VeiculoPlacaUtil
{
    private static readonly Regex PlacaAntiga = PlacaAntigaRegex();
    private static readonly Regex PlacaMercosul = PlacaMercosulRegex();

    /// <summary>Normaliza para gravação e comparação de placas padrão ou identificação temporária.</summary>
    public static string Normalizar(string? placaInformada)
    {
        if (string.IsNullOrWhiteSpace(placaInformada))
            throw new ArgumentException("Informe a placa ou identificação do veículo.");

        var trimmed = placaInformada.Trim();
        var compact = trimmed.Replace("-", string.Empty, StringComparison.Ordinal)
            .Replace(" ", string.Empty, StringComparison.Ordinal)
            .ToUpperInvariant();

        if (PlacaAntiga.IsMatch(compact) || PlacaMercosul.IsMatch(compact))
            return compact;

        return trimmed;
    }

    public static bool EhPlacaPadrao(string placaNormalizada)
    {
        var compact = placaNormalizada.Replace("-", string.Empty, StringComparison.Ordinal)
            .Replace(" ", string.Empty, StringComparison.Ordinal)
            .ToUpperInvariant();
        return PlacaAntiga.IsMatch(compact) || PlacaMercosul.IsMatch(compact);
    }

    public static string ChaveComparacao(string placaGravada) =>
        EhPlacaPadrao(placaGravada)
            ? placaGravada.Replace("-", string.Empty, StringComparison.Ordinal)
                .Replace(" ", string.Empty, StringComparison.Ordinal)
                .ToUpperInvariant()
            : placaGravada.Trim();

    public static bool MesmaPlaca(string a, string b) =>
        string.Equals(ChaveComparacao(a), ChaveComparacao(b), StringComparison.OrdinalIgnoreCase);

    [GeneratedRegex(@"^[A-Z]{3}[0-9]{4}$", RegexOptions.CultureInvariant)]
    private static partial Regex PlacaAntigaRegex();

    [GeneratedRegex(@"^[A-Z]{3}[0-9][A-Z][0-9]{2}$", RegexOptions.CultureInvariant)]
    private static partial Regex PlacaMercosulRegex();
}