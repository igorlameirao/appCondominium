namespace AppCondominium.Domain.Entities;

public class EncomendaNotificacaoEmail
{
    public ulong? IdEncomendaNotificacaoEmail { get; set; }
    public uint IdCondominio { get; set; }
    public ulong IdGuardaEncomenda { get; set; }
    public string CodigoTipo { get; set; } = string.Empty;
    public string Situacao { get; set; } = EncomendaNotificacaoSituacao.PendenteEnfileiramento;
    public long? IdEmailQueue { get; set; }
    public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
}

public static class EncomendaNotificacaoSituacao
{
    public const string PendenteEnfileiramento = "PendenteEnfileiramento";
    public const string Parcial = "Parcial";
    public const string Enfileirado = "Enfileirado";
    public const string Ignorado = "Ignorado";
}

public static class EncomendaNotificacaoTipos
{
    public const string Recebida = "ENCOMENDA_RECEBIDA";
    public const string Retirada = "ENCOMENDA_RETIRADA";
}