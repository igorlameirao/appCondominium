namespace AppCondominium.Domain.Entities;

public class GuardaEncomenda
{
    public ulong? IdGuardaEncomenda { get; set; }
    public uint? IdCondominio { get; set; }
    public uint? IdUnidade { get; set; }
    public uint? IdVinculoDestinatario { get; set; }
    public string? CodigoEncomenda { get; set; }
    public byte? Situacao { get; set; }
    public uint? IdLocal { get; set; }
    public string? Transportadora { get; set; }
    public string? CodigoRastreio { get; set; }
    public string? ChaveFotoEncomenda { get; set; }
    public DateTime? DataHoraEntrada { get; set; }
    public uint? IdPessoaEntrada { get; set; }
    public byte? TipoRetirante { get; set; }
    public string? NomeRetirante { get; set; }
    public string? DocumentoRetirante { get; set; }
    public byte? MetodoValidacao { get; set; }
    public ulong? IdAutorizacaoRetirada { get; set; }
    public ulong? IdPassaporteRetirada { get; set; }
    public uint? IdPessoaFuncionarioRetirada { get; set; }
    public DateTime? DataHoraRetirada { get; set; }
}