namespace AppCondominium.Application.Veiculos;

public static class VeiculoHistoricoTipoMovimentacao
{
    public const string ComEntrada = "com_entrada";
    public const string SaidaAvulsa = "saida_avulsa";

    public static bool EhValorConhecido(string? valor) =>
        string.IsNullOrWhiteSpace(valor)
        || string.Equals(valor, ComEntrada, StringComparison.OrdinalIgnoreCase)
        || string.Equals(valor, SaidaAvulsa, StringComparison.OrdinalIgnoreCase);
}