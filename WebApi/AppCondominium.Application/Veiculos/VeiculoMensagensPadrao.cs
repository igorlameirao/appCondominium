namespace AppCondominium.Application.Veiculos;

public static class VeiculoMensagensPadrao
{
    public const string PlacaJaCadastrada =
        "A placa informada já está cadastrada neste condomínio.";

    public const string PlacaInativaReativar =
        "Existe um veículo inativo com esta placa. Confirme a reativação para continuar.";

    public const string AlertaLimiteUnidade =
        "A unidade {Unidade} já possui {ContagemVeiculosPresentes} e o limite configurado é {ContagemVagasLimite}. Deseja continuar?";

    public const string BloqueioLimiteUnidade =
        "Entrada bloqueada: a unidade {Unidade} já atingiu o limite de {ContagemVagasLimite} com {ContagemVeiculosPresentes}. Placa {Placa}.";

    public const string AlertaCapacidadeGeral =
        "A capacidade geral do condomínio ({ContagemVagasLimite}) já está em uso ({ContagemPresentesGeral}). Deseja continuar?";

    public static string ContagemVeiculosPresentes(int quantidade) =>
        quantidade == 1 ? "1 veículo presente" : $"{quantidade} veículos presentes";

    public static string ContagemVagasLimite(int quantidade) =>
        quantidade == 1 ? "1 vaga" : $"{quantidade} vagas";

    public static string ContagemPresentesGeral(int quantidade) =>
        quantidade == 1 ? "1 presente" : $"{quantidade} presentes";

    private static readonly HashSet<string> Placeholders = new(StringComparer.Ordinal)
    {
        "{QuantidadeVagas}", "{VeiculosPresentes}", "{Unidade}", "{Placa}",
        "{ContagemVeiculosPresentes}", "{ContagemVagasLimite}", "{ContagemPresentesGeral}"
    };

    public static string Interpolar(string? template, IReadOnlyDictionary<string, string> valores)
    {
        var texto = string.IsNullOrWhiteSpace(template) ? string.Empty : template;
        foreach (var kv in valores)
        {
            var chave = kv.Key.StartsWith('{') ? kv.Key : "{" + kv.Key + "}";
            if (!Placeholders.Contains(chave)) continue;
            texto = texto.Replace(chave, kv.Value ?? string.Empty, StringComparison.Ordinal);
        }

        return texto;
    }

    public static string ResolverTemplate(string? personalizada, string padrao) =>
        string.IsNullOrWhiteSpace(personalizada) ? padrao : personalizada.Trim();
}