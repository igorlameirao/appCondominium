namespace AppCondominium.Domain.Entities;

public class EncomendaEvento
{
    public ulong? IdEncomendaEvento { get; set; }
    public uint? IdCondominio { get; set; }
    public ulong? IdGuardaEncomenda { get; set; }
    public ulong? IdAutorizacaoRetirada { get; set; }
    public string? TipoEvento { get; set; }
    public DateTime? DataHoraEvento { get; set; }
    public uint? IdPessoaAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public string? Detalhe { get; set; }
}