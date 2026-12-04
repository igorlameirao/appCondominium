namespace AppCondominium.Domain.Entities;

public class EncomendaPassaporteValidacaoSessao
{
    public ulong? IdPassaporteValidacaoSessao { get; set; }
    public string? TokenHash { get; set; }
    public ulong? IdPassaporteRetirada { get; set; }
    public uint? IdPessoaPorteiro { get; set; }
    public uint? IdCondominio { get; set; }
    public DateTime? DataCriacao { get; set; }
    public DateTime? DataExpiracao { get; set; }
    public byte? Situacao { get; set; }
}