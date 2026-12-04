namespace AppCondominium.Domain.Entities;

public class EncomendaNotificacaoPush
{
    public ulong? IdEncomendaNotificacaoPush { get; set; }
    public uint IdCondominio { get; set; }
    public ulong IdGuardaEncomenda { get; set; }
    public string CodigoTipo { get; set; } = string.Empty;
    public string Situacao { get; set; } = EncomendaNotificacaoPushSituacao.PendenteEnvio;
    public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
}

public class EncomendaNotificacaoPushDispositivo
{
    public ulong? IdEncomendaNotificacaoPushDispositivo { get; set; }
    public ulong IdEncomendaNotificacaoPush { get; set; }
    public ulong IdPessoaDispositivoPush { get; set; }
    public string Situacao { get; set; } = EncomendaNotificacaoPushDispositivoSituacao.Pendente;
    public string? FcmMessageId { get; set; }
    public string? CodigoErro { get; set; }
    public DateTime? DataUltimaTentativa { get; set; }
}

public static class EncomendaNotificacaoPushSituacao
{
    public const string PendenteEnvio = "PendenteEnvio";
    public const string Parcial = "Parcial";
    public const string Concluido = "Concluido";
    public const string Ignorado = "Ignorado";
}

public static class EncomendaNotificacaoPushDispositivoSituacao
{
    public const string Pendente = "Pendente";
    public const string AceitoFcm = "AceitoFcm";
    public const string Falha = "Falha";
    public const string Ignorado = "Ignorado";
}