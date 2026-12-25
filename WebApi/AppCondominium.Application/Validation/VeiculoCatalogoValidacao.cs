using System.Text.RegularExpressions;

namespace AppCondominium.Application.Validation;

/// <summary>Regras portadas do SCO (MD001): nome sem versão/motorização; tipo 1–6.</summary>
public static partial class VeiculoCatalogoValidacao
{
    public static string NormalizarNome(string? entrada)
    {
        if (string.IsNullOrWhiteSpace(entrada)) return string.Empty;
        return EspacosMultiplos().Replace(entrada.Trim(), " ");
    }

    public static void GarantirNomeSemVersaoOuMotorizacao(string rotuloCampo, string nomeNormalizado)
    {
        if (string.IsNullOrEmpty(nomeNormalizado))
            throw new ArgumentException($"{rotuloCampo} é obrigatório.");

        if (PareceConterVersaoAnoOuMotorizacao(nomeNormalizado))
        {
            throw new ArgumentException(
                $"{rotuloCampo}: informe apenas o nome, sem versão, motorização, cilindrada ou ano de modelo. " +
                "Ex.: use \"Civic\" em vez de \"Civic 1.0\" ou \"Civic 2020\".");
        }
    }

    public static bool PareceConterVersaoAnoOuMotorizacao(string nomeNormalizado)
    {
        if (string.IsNullOrEmpty(nomeNormalizado)) return false;
        if (Ano19xx20xx().IsMatch(nomeNormalizado)) return true;
        if (CilindradaComUnidade().IsMatch(nomeNormalizado)) return true;
        if (CilindradaDoisDigitos().IsMatch(nomeNormalizado)) return true;
        if (TecnologiaMotor().IsMatch(nomeNormalizado)) return true;
        return Regex.IsMatch(nomeNormalizado, @"(?i)\bvers[ãa]o\b");
    }

    [GeneratedRegex(@"\b(19[89]\d|20[0-3]\d)\b", RegexOptions.CultureInvariant)]
    private static partial Regex Ano19xx20xx();

    [GeneratedRegex(
        @"\b\d[.,]\d{1,2}\s*([lL]|cc|CC|CV|cv|hp|HP|kW|kw|PS|ps)\b",
        RegexOptions.CultureInvariant)]
    private static partial Regex CilindradaComUnidade();

    [GeneratedRegex(@"\b\d[.,]\d{1,2}\b", RegexOptions.CultureInvariant)]
    private static partial Regex CilindradaDoisDigitos();

    [GeneratedRegex(
        @"(?i)\b(tdi|tsi|gdi|hdi|8v|12v|16v|20v|24v|v6|v8|v10|v12|w12|bifuel|biturbo|sc15|e\-?torq|e\-?vct|e\-?coboost|cdi|hfc|dci|jtd|thp|cr\-?di|d4d|flex\s+power|turbo\s+intercooled)\b")]
    private static partial Regex TecnologiaMotor();

    [GeneratedRegex(@"\s+")]
    private static partial Regex EspacosMultiplos();
}