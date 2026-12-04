namespace AppCondominium.Application.Common;

/// <summary>Formatação centralizada de rótulos de unidade para API e mobile.</summary>
public static class UnidadeExibicao
{
    public const string Separador = " — ";

    /// <summary>Monta o texto base: bloco + sufixo numérico (ex. «Unidade 101» ou «Apto 101»).</summary>
    public static string FormatarPartes(string? blocoDescricao, uint? numero, string rotuloNumero = "Unidade")
    {
        var partes = new List<string>(2);
        if (!string.IsNullOrWhiteSpace(blocoDescricao))
            partes.Add(blocoDescricao.Trim());
        if (numero.HasValue)
            partes.Add($"{rotuloNumero} {numero.Value}");
        return partes.Count > 0 ? string.Join(Separador, partes) : string.Empty;
    }

    /// <summary>Rótulo para uma unidade isolada (sem deduplicação em lote).</summary>
    public static string FormatarDescricaoExibicao(string? blocoDescricao, uint? numero, uint idUnidade, string rotuloNumero = "Unidade")
    {
        var baseLabel = FormatarPartes(blocoDescricao, numero, rotuloNumero);
        return string.IsNullOrEmpty(baseLabel) ? $"#{idUnidade}" : baseLabel;
    }

    /// <summary>Atribui <see cref="UnidadeConsultaDto.DescricaoExibicao"/> com resolução de colisões no lote.</summary>
    public static void PreencherDescricoesExibicao(
        IList<UnidadeConsultaDto> itens,
        IReadOnlyDictionary<uint, string?> blocoDescricaoPorIdBloco,
        string rotuloNumero = "Unidade")
    {
        if (itens.Count == 0)
            return;

        var entradas = new List<(int Index, uint IdUnidade, string Base)>(itens.Count);
        for (var i = 0; i < itens.Count; i++)
        {
            var u = itens[i];
            var id = u.IdUnidade ?? 0;
            string? bloco = null;
            if (u.IdBloco is uint idBloco && blocoDescricaoPorIdBloco.TryGetValue(idBloco, out var d))
                bloco = d;

            var baseLabel = id == 0
                ? string.Empty
                : FormatarPartes(bloco, u.Numero, rotuloNumero);
            entradas.Add((i, id, baseLabel));
        }

        var contagem = entradas
            .Where(e => !string.IsNullOrEmpty(e.Base))
            .GroupBy(e => e.Base, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.OrdinalIgnoreCase);

        foreach (var (index, idUnidade, baseLabel) in entradas)
        {
            if (idUnidade == 0)
            {
                itens[index].DescricaoExibicao = "#0";
                continue;
            }

            if (string.IsNullOrEmpty(baseLabel))
            {
                itens[index].DescricaoExibicao = $"#{idUnidade}";
                continue;
            }

            if (contagem.TryGetValue(baseLabel, out var qtd) && qtd > 1)
                itens[index].DescricaoExibicao = $"{baseLabel} #{idUnidade}";
            else
                itens[index].DescricaoExibicao = baseLabel;
        }
    }

    /// <summary>Mapa idUnidade → descrição com deduplicação no conjunto informado.</summary>
    public static IReadOnlyDictionary<uint, string> MapaDescricoesExibicao(
        IEnumerable<(uint IdUnidade, string? BlocoDescricao, uint? Numero)> unidades,
        string rotuloNumero = "Unidade")
    {
        var rows = unidades.ToList();
        if (rows.Count == 0)
            return new Dictionary<uint, string>();

        var entradas = new List<(uint IdUnidade, string Base)>(rows.Count);
        foreach (var (idUnidade, bloco, numero) in rows)
        {
            var baseLabel = FormatarPartes(bloco, numero, rotuloNumero);
            entradas.Add((idUnidade, baseLabel));
        }

        var contagem = entradas
            .Where(e => !string.IsNullOrEmpty(e.Base))
            .GroupBy(e => e.Base, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.OrdinalIgnoreCase);

        var map = new Dictionary<uint, string>();
        foreach (var (idUnidade, baseLabel) in entradas)
        {
            string desc;
            if (string.IsNullOrEmpty(baseLabel))
                desc = $"#{idUnidade}";
            else if (contagem.TryGetValue(baseLabel, out var qtd) && qtd > 1)
                desc = $"{baseLabel} #{idUnidade}";
            else
                desc = baseLabel;
            map[idUnidade] = desc;
        }

        return map;
    }
}