using AppCondominium.Domain.Enums;

namespace AppCondominium.Application.Dtos;

public sealed class AuditoriaFiltroDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public DateTime? DataInicio { get; set; }
    public DateTime? DataFim { get; set; }
    public string? Entidade { get; set; }
    public string? EntidadeId { get; set; }
    public TipoOperacaoAuditoria? TipoOperacao { get; set; }
    public string? Acao { get; set; }
    public uint? IdPessoaAtor { get; set; }
    public OrigemOperacaoAuditoria? Origem { get; set; }
    public string? Modulo { get; set; }
}

public sealed class AuditoriaListaItemDto
{
    public ulong IdAuditoria { get; set; }
    public uint? IdCondominio { get; set; }
    public string Entidade { get; set; } = "";
    public string EntidadeId { get; set; } = "";
    public string? EntidadeRotulo { get; set; }
    public string Modulo { get; set; } = "";
    public TipoOperacaoAuditoria TipoOperacao { get; set; }
    public string Acao { get; set; } = "";
    public uint? IdPessoaAtor { get; set; }
    public string? NomeAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public uint? IdPerfilAtor { get; set; }
    public string? NomePerfil { get; set; }
    public DateTime DataHora { get; set; }
    public OrigemOperacaoAuditoria Origem { get; set; }
    public string? Ip { get; set; }
}

public sealed class AuditoriaResponsavelLookupDto
{
    public uint IdPessoa { get; set; }
    public string Nome { get; set; } = "";
}

public sealed class AuditoriaDadoLinhaDto
{
    public string Campo { get; set; } = "";
    public string? Valor { get; set; }
    public string? ValorAnterior { get; set; }
    public string? ValorNovo { get; set; }
}

public sealed class AuditoriaDetalheDto
{
    public ulong IdAuditoria { get; set; }
    public uint? IdCondominio { get; set; }
    public string Entidade { get; set; } = "";
    public string EntidadeId { get; set; } = "";
    public string? EntidadeRotulo { get; set; }
    public string Modulo { get; set; } = "";
    public TipoOperacaoAuditoria TipoOperacao { get; set; }
    public string Acao { get; set; } = "";
    public uint? IdPessoaAtor { get; set; }
    public string? NomeAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public string? VinculoAtorRotulo { get; set; }
    public uint? IdPerfilAtor { get; set; }
    public string? NomePerfil { get; set; }
    public DateTime DataHora { get; set; }
    public OrigemOperacaoAuditoria Origem { get; set; }
    public string? Ip { get; set; }
    /// <summary>JSON sanitizado (uso interno/API); a UI usa <see cref="LinhasDados"/>.</summary>
    public string? Dados { get; set; }
    public IReadOnlyList<AuditoriaDadoLinhaDto> LinhasDados { get; set; } = Array.Empty<AuditoriaDadoLinhaDto>();
}
