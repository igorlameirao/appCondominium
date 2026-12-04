namespace AppCondominium.Domain.Entities;

public class EncomendaNotificacaoEmailDestinatario
{
    public ulong? IdEncomendaNotificacaoEmailDestinatario { get; set; }
    public ulong IdEncomendaNotificacaoEmail { get; set; }
    public uint IdPessoa { get; set; }
    public string ChaveIdempotencia { get; set; } = string.Empty;
    public string Situacao { get; set; } = EncomendaNotificacaoEmailDestinatarioSituacao.PendenteEnfileiramento;
    public long? IdEmailQueue { get; set; }
    public DateTime? DataUltimaTentativa { get; set; }
    public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
}

public static class EncomendaNotificacaoEmailDestinatarioSituacao
{
    public const string PendenteEnfileiramento = "PendenteEnfileiramento";
    public const string FalhaEnfileiramento = "FalhaEnfileiramento";
    public const string Enfileirado = "Enfileirado";
    public const string Ignorado = "Ignorado";

    public static bool Terminal(string situacao) =>
        situacao is Enfileirado or Ignorado;

    public static bool PrecisaProcessar(string situacao) =>
        situacao is PendenteEnfileiramento or FalhaEnfileiramento;
}