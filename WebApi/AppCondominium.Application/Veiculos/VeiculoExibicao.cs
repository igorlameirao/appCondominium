namespace AppCondominium.Application.Veiculos;

public static class VeiculoExibicao
{
    /// <summary>Evita repetir o fabricante quando o nome do modelo já o inclui (ex.: Fiat + Fiat Argo).</summary>
    public static string FormatarDescricaoModelo(string? fabricanteNome, string? modeloNome)
    {
        var fabricante = (fabricanteNome ?? string.Empty).Trim();
        var modelo = (modeloNome ?? string.Empty).Trim();
        if (modelo.Length == 0)
            return fabricante;
        if (fabricante.Length == 0)
            return modelo;
        if (modelo.StartsWith(fabricante, StringComparison.OrdinalIgnoreCase))
        {
            if (modelo.Length == fabricante.Length)
                return modelo;
            var sep = modelo[fabricante.Length];
            if (sep is ' ' or '-' or '/')
                return modelo;
        }

        return $"{fabricante} {modelo}";
    }
}