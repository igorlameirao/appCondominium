namespace AppCondominium.Application.Common;

/// <summary>Formatação centralizada de rótulos de unidade para API e mobile.</summary>
public static class UnidadeExibicao
{
    public const string Separador = " — ";

    /// <summary>Monta o texto base: bloco + sufixo numérico (ex. «Torre A — Unidade 101»).</summary>
    public static string FormatarPartes(string? blocoDescricao, uint? numero, string rotuloNumero = "Unidade")
    {
        var partes = new List<string>(2);
        if (!string.IsNullOrWhiteSpace(blocoDescricao))
            partes.Add(blocoDescricao.Trim());
        if (numero.HasValue)
            partes.Add($"{rotuloNumero} {numero.Value}");
        return partes.Count > 0 ? string.Join(Separador, partes) : string.Empty;
    }

    /// <summary>Rótulo para uma unidade isolada.</summary>
    public static string FormatarDescricaoExibicao(string? blocoDescricao, uint? numero, uint idUnidade, string rotuloNumero = "Unidade")
    {
        var baseLabel = FormatarPartes(blocoDescricao, numero, rotuloNumero);
        return string.IsNullOrEmpty(baseLabel) ? $"#{idUnidade}" : baseLabel;
    }

    /// <summary>Atribui <see cref="UnidadeConsultaDto.DescricaoExibicao"/> no lote informado.</summary>
    public static void PreencherDescricoesExibicao(
        IList<UnidadeConsultaDto> itens,
        IReadOnlyDictionary<uint, string?> blocoDescricaoPorIdBloco,
        string rotuloNumero = "Unidade")
    {
        if (itens.Count == 0)
            return;

        for (var i = 0; i < itens.Count; i++)
        {
            var u = itens[i];
            var id = u.IdUnidade ?? 0;
            string? bloco = null;
            if (u.IdBloco is uint idBloco && blocoDescricaoPorIdBloco.TryGetValue(idBloco, out var d))
                bloco = d;

            itens[i].DescricaoExibicao = id == 0
                ? "#0"
                : FormatarDescricaoExibicao(bloco, u.Numero, id, rotuloNumero);
        }
    }

    /// <summary>Mapa idUnidade → descrição canônica.</summary>
    public static IReadOnlyDictionary<uint, string> MapaDescricoesExibicao(
        IEnumerable<(uint IdUnidade, string? BlocoDescricao, uint? Numero)> unidades,
        string rotuloNumero = "Unidade")
    {
        var map = new Dictionary<uint, string>();
        foreach (var (idUnidade, bloco, numero) in unidades)
            map[idUnidade] = FormatarDescricaoExibicao(bloco, numero, idUnidade, rotuloNumero);
        return map;
    }
}
