using AppCondominium.Domain.Enums;

namespace AppCondominium.Domain.Entities;

public class AuditoriaLog
{
    public ulong IdAuditoria { get; set; }
    public uint? IdCondominio { get; set; }
    public string Entidade { get; set; } = "";
    public string EntidadeId { get; set; } = "";
    public TipoOperacaoAuditoria TipoOperacao { get; set; }
    public string Acao { get; set; } = "";
    public uint? IdPessoaAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public uint? IdPerfilAtor { get; set; }
    public DateTime DataHora { get; set; }
    public OrigemOperacaoAuditoria Origem { get; set; }
    public string? Ip { get; set; }
    public string? Dados { get; set; }
}
