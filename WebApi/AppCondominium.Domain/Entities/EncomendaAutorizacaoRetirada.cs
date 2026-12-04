namespace AppCondominium.Domain.Entities;

public class EncomendaAutorizacaoRetirada
{
    public ulong? IdAutorizacaoRetirada { get; set; }
    public uint? IdCondominio { get; set; }
    public byte? TipoAutorizacao { get; set; }
    public ulong? IdGuardaEncomenda { get; set; }
    public uint? IdVinculoConcedente { get; set; }
    public uint? IdPessoaTerceiro { get; set; }
    public string? NomeTerceiro { get; set; }
    public byte? Situacao { get; set; }
    public DateTime? DataCriacao { get; set; }
    public uint? IdPessoaCriador { get; set; }
    public DateTime? DataValidade { get; set; }
    public DateTime? DataRevogacao { get; set; }
}