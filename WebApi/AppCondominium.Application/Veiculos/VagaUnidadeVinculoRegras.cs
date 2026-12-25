namespace AppCondominium.Application.Veiculos;

public static class VagaUnidadeVinculoRegras
{
    /// <summary>
    /// Valida inclusão ou transferência de vínculo (contagem já exclui a vaga em edição, quando aplicável).
    /// </summary>
    public static void GarantirVinculoPermitido(int? quantidadeVagasUnidade, int vagasJaVinculadas, string rotuloUnidade)
    {
        if (quantidadeVagasUnidade is null or <= 0)
            throw new ArgumentException(VagaUnidadeVinculoMensagens.UnidadeSemQuantidadeVagas);

        if (vagasJaVinculadas >= quantidadeVagasUnidade)
        {
            throw new ArgumentException(VagaUnidadeVinculoMensagens.FormatarLimite(
                rotuloUnidade,
                vagasJaVinculadas,
                quantidadeVagasUnidade.Value));
        }
    }

    /// <summary>
    /// Impede reduzir (ou zerar) QuantidadeVagas da unidade abaixo do total de vagas vinculadas.
    /// </summary>
    public static void GarantirQuantidadeNaoAbaixoVinculadas(int? novaQuantidade, int vagasVinculadas)
    {
        if (vagasVinculadas <= 0) return;

        if (novaQuantidade is null || novaQuantidade < vagasVinculadas)
            throw new ArgumentException(VagaUnidadeVinculoMensagens.FormatarReducao(novaQuantidade, vagasVinculadas));
    }
}