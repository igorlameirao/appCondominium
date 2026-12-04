namespace AppCondominium.Domain.Entities;

public class EncomendaNotificacaoPushDestinatario
{
    public ulong? IdEncomendaNotificacaoPushDestinatario { get; set; }
    public ulong IdEncomendaNotificacaoPush { get; set; }
    public uint IdPessoa { get; set; }
    public string Situacao { get; set; } = EncomendaNotificacaoPushDestinatarioSituacao.Pendente;
    public DateTime? DataUltimaTentativa { get; set; }
    public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
}

public static class EncomendaNotificacaoPushDestinatarioSituacao
{
    public const string Pendente = "Pendente";
    public const string Parcial = "Parcial";
    public const string Concluido = "Concluido";
    public const string Ignorado = "Ignorado";

    public static bool Terminal(string situacao) =>
        situacao is Concluido or Ignorado;
}