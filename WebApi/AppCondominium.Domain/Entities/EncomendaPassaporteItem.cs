namespace AppCondominium.Domain.Entities;

public class EncomendaPassaporteItem
{
    public ulong? IdPassaporteItem { get; set; }
    public uint? IdCondominio { get; set; }
    public ulong? IdPassaporteRetirada { get; set; }
    public ulong? IdGuardaEncomenda { get; set; }
    public ulong? IdAutorizacaoRetirada { get; set; }
    public byte? SituacaoItem { get; set; }
}