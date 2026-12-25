namespace AppCondominium.Application.Veiculos;

/// <summary>
/// Mensagens do limite de vínculo vaga↔unidade (cadastro administrativo; independente de ModoControleLimiteVagas).
/// </summary>
public static class VagaUnidadeVinculoMensagens
{
    public const string UnidadeSemQuantidadeVagas =
        "A unidade selecionada não possui quantidade de vagas configurada ou está zerada. Informe a quantidade na unidade antes de vincular vagas.";

    public static string FormatarLimite(string rotuloUnidade, int vagasVinculadas, int quantidadeVagas)
    {
        var possui = FrasePossuiVagasVinculadas(vagasVinculadas);
        return $"A unidade {rotuloUnidade} já {possui}. O limite configurado na unidade é {quantidadeVagas}.";
    }

    public static string FormatarReducao(int? quantidadeVagas, int vagasVinculadas)
    {
        var destino = quantidadeVagas is null ? "vazio" : quantidadeVagas.Value.ToString();
        var existem = FraseExistemVagasVinculadas(vagasVinculadas);
        return $"Não é possível alterar a quantidade de vagas da unidade para {destino}: {existem} a esta unidade (qualquer status).";
    }

    private static string FrasePossuiVagasVinculadas(int n) =>
        n == 1 ? "possui 1 vaga vinculada" : $"possui {n} vagas vinculadas";

    private static string FraseExistemVagasVinculadas(int n) =>
        n == 1 ? "existe 1 vaga vinculada" : $"existem {n} vagas vinculadas";
}