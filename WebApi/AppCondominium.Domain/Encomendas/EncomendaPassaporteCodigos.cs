namespace AppCondominium.Domain.Encomendas;

public static class TipoVinculoPassaporteCodigos
{
    public const byte PontualLote = 0;
    public const byte Permanente = 1;
    /// <summary>Passaporte emitido em Minhas encomendas, sem autorização prévia (itens por encomenda).</summary>
    public const byte EncomendasMorador = 2;
}

public static class SituacaoPassaporteRetiradaCodigos
{
    public const byte Ativo = 0;
    public const byte Esgotado = 1;
    public const byte Expirado = 2;
    public const byte Cancelado = 3;
    public const byte Substituto = 4;
}

public static class SituacaoPassaporteItemCodigos
{
    public const byte Elegivel = 0;
    public const byte Retirado = 1;
    public const byte Inelegivel = 2;
}

public static class SituacaoPassaporteValidacaoSessaoCodigos
{
    public const byte Ativa = 0;
    public const byte Consumida = 1;
    public const byte Expirada = 2;
}

public static class EncomendaPassaporteValidadeHoras
{
    public static readonly int[] Permitidas = [2, 6, 24, 48];
    public const int Padrao = 24;

    public static bool Permitida(int horas) =>
        Permitidas.Contains(horas);
}

public static class EncomendaPassaporteEventoTipos
{
    public const string PassaporteEmitido = "PASSAPORTE_EMITIDO";
    public const string PassaporteReemitido = "PASSAPORTE_REEMITIDO";
    public const string PassaporteCancelado = "PASSAPORTE_CANCELADO";
    public const string PassaporteValidacaoOk = "PASSAPORTE_VALIDACAO_OK";
    public const string PassaporteValidacaoFalha = "PASSAPORTE_VALIDACAO_FALHA";
    public const string PassaporteSessaoCriada = "PASSAPORTE_SESSAO_CRIADA";
    public const string PassaporteConfirmacaoRetirada = "PASSAPORTE_CONFIRMACAO_RETIRADA";
}