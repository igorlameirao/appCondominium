namespace AppCondominium.Domain.Entities;

public class CategoriaChamado
{
    public uint? IdCategoriaChamado { get; set; }
    public uint? IdCondominio { get; set; }
    public string? Nome { get; set; }
    public ushort Ordem { get; set; }
    public bool Ativo { get; set; } = true;
}

public class Chamado
{
    public ulong? IdChamado { get; set; }
    public uint? IdCondominio { get; set; }
    public uint? IdCategoriaChamado { get; set; }
    public string? Assunto { get; set; }
    public string? Descricao { get; set; }
    public string? LocalProblema { get; set; }
    public byte Visibilidade { get; set; }
    public byte Situacao { get; set; }
    public DateTime DataHoraAbertura { get; set; }
    public uint? IdPessoaAutor { get; set; }
    public uint? IdVinculoAutor { get; set; }
    public uint? IdUnidade { get; set; }
    public uint? IdBloco { get; set; }
    public bool AbertoPelaAdministracao { get; set; }
    public ulong? IdChamadoHistoricoReaberturaPendente { get; set; }
    public DateTime DataHoraUltimaMovimentacao { get; set; }
}

public class ChamadoHistorico
{
    public ulong? IdChamadoHistorico { get; set; }
    public ulong? IdChamado { get; set; }
    public uint? IdCondominio { get; set; }
    public string? TipoHistorico { get; set; }
    public DateTime DataHora { get; set; }
    public uint? IdPessoaAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public string? Conteudo { get; set; }
    public byte? SituacaoAnterior { get; set; }
    public byte? SituacaoNova { get; set; }
    public byte? VisibilidadeAnterior { get; set; }
    public byte? VisibilidadeNova { get; set; }
    public ulong? IdChamadoHistoricoReferencia { get; set; }
    public bool Publicado { get; set; }
    public string? ChavePublicacao { get; set; }
}

public class ArquivoArmazenado
{
    public ulong? IdArquivoArmazenado { get; set; }
    public uint? IdCondominio { get; set; }
    public string? ChaveArmazenamento { get; set; }
    public string? ContentType { get; set; }
    public ulong TamanhoBytes { get; set; }
    public uint? IdPessoaInclusao { get; set; }
    public DateTime DataHoraInclusao { get; set; }
}

public class ChamadoHistoricoArquivo
{
    public ulong? IdChamadoHistoricoArquivo { get; set; }
    public ulong? IdChamadoHistorico { get; set; }
    public ulong? IdArquivoArmazenado { get; set; }
    public uint? IdCondominio { get; set; }
    public ushort Ordem { get; set; }
}

public class ChamadoSeguidor
{
    public ulong? IdChamadoSeguidor { get; set; }
    public ulong? IdChamado { get; set; }
    public uint? IdCondominio { get; set; }
    public uint? IdVinculo { get; set; }
    public uint? IdPessoa { get; set; }
    public DateTime DataHoraInclusao { get; set; }
}

public class ChamadoNotificacaoDestinatario
{
    public ulong? IdChamadoNotificacaoDestinatario { get; set; }
    public uint? IdCondominio { get; set; }
    public uint? IdPerfil { get; set; }
    public uint? IdPessoa { get; set; }
}

public class ChamadoNotificacaoEntrega
{
    public ulong? IdChamadoNotificacaoEntrega { get; set; }
    public uint? IdCondominio { get; set; }
    public ulong? IdChamado { get; set; }
    public ulong? IdChamadoHistorico { get; set; }
    public string? CodigoTipo { get; set; }
    public string? Canal { get; set; }
    public uint? IdPessoa { get; set; }
    public string? ChaveIdempotencia { get; set; }
    public string Situacao { get; set; } = "Pendente";
    public ushort Tentativas { get; set; }
    public DateTime? ProximaTentativaEm { get; set; }
    public string? UltimoErro { get; set; }
    public long? IdEmailQueue { get; set; }
    public string? EstadoEnvioPush { get; set; }
    public DateTime DataCriacao { get; set; }
    public DateTime? DataUltimaTentativa { get; set; }
}