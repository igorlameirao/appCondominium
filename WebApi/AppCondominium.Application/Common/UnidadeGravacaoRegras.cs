using AppCondominium.Domain.Entities;

namespace AppCondominium.Application.Common;

/// <summary>Regras de campo para inclusão/alteração de unidade. IdBloco é sempre opcional.</summary>
public static class UnidadeGravacaoRegras
{
    public const string MensagemNumeroObrigatorio = "Informe o número da unidade.";
    public const string MensagemBlocoInvalido = "Bloco inválido para este condomínio.";
    public const string MensagemDuplicataComBloco = "Já existe uma unidade com este número neste bloco.";
    public const string MensagemDuplicataSemBloco = "Já existe uma unidade com este número sem bloco neste condomínio.";

    public static void Normalizar(Unidade entity)
    {
        if (entity.IdBloco == 0)
            entity.IdBloco = null;
    }

    public static void ValidarCampos(Unidade entity)
    {
        if (entity.Numero is null)
            throw new ArgumentException(MensagemNumeroObrigatorio);
    }

    public static string MensagemDuplicata(uint? idBloco) =>
        idBloco is null ? MensagemDuplicataSemBloco : MensagemDuplicataComBloco;
}
