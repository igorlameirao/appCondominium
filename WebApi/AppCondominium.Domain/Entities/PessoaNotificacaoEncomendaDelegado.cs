namespace AppCondominium.Domain.Entities;

public class PessoaNotificacaoEncomendaDelegado
{
    public ulong? IdPessoaNotificacaoEncomendaDelegado { get; set; }
    public uint IdCondominio { get; set; }
    public uint IdVinculoTitular { get; set; }
    public uint IdPessoaDelegada { get; set; }
    public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
    public DateTime DataAtualizacao { get; set; } = DateTime.UtcNow;
}