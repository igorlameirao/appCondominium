namespace AppCondominium.Domain.Auditoria;

public static class AuditoriaAcoes
{
    public const string Incluir = "INCLUIR";
    public const string Alterar = "ALTERAR";
    public const string Inativar = "INATIVAR";
    public const string Reativar = "REATIVAR";
    public const string Excluir = "EXCLUIR";
    public const string Restaurar = "RESTAURAR";

    public const string TrocarPlaca = "TROCAR_PLACA";
    public const string TransferirUnidade = "TRANSFERIR_UNIDADE";
    public const string SaidaAvulsa = "SAIDA_AVULSA";
    public const string LiberacaoExcepcional = "LIBERACAO_EXCEPCIONAL";
    public const string CancelarEntrada = "CANCELAR_ENTRADA";
    public const string CancelarSaida = "CANCELAR_SAIDA";

    public static readonly HashSet<string> Codigos = new(StringComparer.Ordinal)
    {
        Incluir, Alterar, Inativar, Reativar, Excluir, Restaurar,
        TrocarPlaca, TransferirUnidade, SaidaAvulsa, LiberacaoExcepcional,
        CancelarEntrada, CancelarSaida
    };

    public static bool ExigeJustificativa(string acao) =>
        acao is CancelarEntrada or CancelarSaida;

    public static bool EhAcaoVeiculoSemJustificativaObrigatoria(string acao) =>
        acao is SaidaAvulsa or LiberacaoExcepcional;
}
