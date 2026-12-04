namespace AppCondominium.Domain.Entities;

public class EncomendaPassaporteRetirada
{
    public ulong? IdPassaporteRetirada { get; set; }
    public uint? IdCondominio { get; set; }
    public byte? TipoVinculo { get; set; }
    public ulong? IdAutorizacaoRetirada { get; set; }
    public uint? IdVinculoConcedente { get; set; }
    public string? NomeTerceiroExibicao { get; set; }
    public string? CredencialHash { get; set; }
    public string? CredencialCriptografada { get; set; }
    public DateTime? DataEmissao { get; set; }
    public DateTime? DataValidade { get; set; }
    public byte? Situacao { get; set; }
    public uint? IdPessoaEmissor { get; set; }
    public ulong? IdPassaporteSubstituido { get; set; }
}