using AppCondominium.Domain.Entities;

namespace AppCondominium.Application.Common;

/// <summary>Regras de campo para inclusão/alteração de bloco. Unicidade ignora trim e maiúsculas.</summary>
public static class BlocoGravacaoRegras
{
    public const string MensagemDescricaoObrigatoria = "Informe a descrição do bloco.";
    public const string MensagemDuplicata = "Já existe um bloco com esta descrição neste condomínio.";

    public static void Normalizar(Bloco entity)
    {
        entity.Descricao = entity.Descricao?.Trim();
    }

    public static void ValidarCampos(Bloco entity)
    {
        if (string.IsNullOrWhiteSpace(entity.Descricao))
            throw new ArgumentException(MensagemDescricaoObrigatoria);
    }

    public static string NormalizarDescricao(string? descricao) =>
        (descricao ?? string.Empty).Trim();

    public static bool DescricoesEquivalentes(string? a, string? b) =>
        string.Equals(NormalizarDescricao(a), NormalizarDescricao(b), StringComparison.OrdinalIgnoreCase);
}
