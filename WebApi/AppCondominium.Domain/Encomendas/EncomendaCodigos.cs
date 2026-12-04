namespace AppCondominium.Domain.Encomendas;

public static class SituacaoEncomendaCodigos
{
    public const byte Pendente = 0;
    public const byte Retirado = 1;
}

public static class TipoRetiranteCodigos
{
    public const byte Destinatario = 0;
    public const byte Terceiro = 1;
}

public static class MetodoValidacaoCodigos
{
    public const byte PresencialSemQr = 0;
    public const byte QrCode = 1;
}

public static class TipoAutorizacaoRetiradaCodigos
{
    public const byte Pontual = 0;
    public const byte Permanente = 1;
}

public static class SituacaoAutorizacaoRetiradaCodigos
{
    public const byte Ativa = 0;
    public const byte Revogada = 1;
    public const byte Usada = 2;
}

/// <summary>Tipo exibido na listagem de autorizações vigentes (morador).</summary>
public static class AutorizacaoVigenteTipoCodigos
{
    public const byte Pontual = 1;
    public const byte PassaporteDigital = 2;
    public const byte Permanente = 3;
}

public static class EncomendaEventoTipos
{
    public const string Recebimento = "RECEBIMENTO";
    public const string Retirada = "RETIRADA";
    public const string AutorizacaoCriada = "AUTORIZACAO_CRIADA";
    public const string AutorizacaoRevogada = "AUTORIZACAO_REVOGADA";
    public const string AutorizacaoConsumida = "AUTORIZACAO_CONSUMIDA";
    public const string AutorizacaoAlterada = "AUTORIZACAO_ALTERADA";
}

public static class LocalTipoCodigos
{
    public const byte Armazenamento = 0;
}