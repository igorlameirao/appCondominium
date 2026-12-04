namespace AppCondominium.Application.Encomendas;

public sealed class ReceberEncomendaRequest
{
    public uint IdUnidade { get; set; }
    public uint IdVinculoDestinatario { get; set; }
    public uint? IdLocal { get; set; }
    public string? Transportadora { get; set; }
    public string? CodigoRastreio { get; set; }
    public string? ChaveFotoEncomenda { get; set; }
}

public sealed class RetirarEncomendaManualRequest
{
    public byte TipoRetirante { get; set; }
    public string? NomeRetirante { get; set; }
    /// <summary>Nome originalmente autorizado/identificado (auditoria quando difere de quem retirou).</summary>
    public string? NomeAutorizadoReferencia { get; set; }
    public string DocumentoRetirante { get; set; } = "";
    public ulong? IdAutorizacaoRetirada { get; set; }
}

public sealed class RetirarEncomendaManualLoteRequest
{
    public List<ulong> IdsGuardaEncomenda { get; set; } = new();
    public byte TipoRetirante { get; set; }
    public string NomeRetirante { get; set; } = "";
    public string? NomeAutorizadoReferencia { get; set; }
    public string DocumentoRetirante { get; set; } = "";
    public ulong? IdAutorizacaoRetirada { get; set; }
}

public sealed class RetirarEncomendaManualLoteResponse
{
    public IReadOnlyList<ulong> IdsGuardaEncomendaRetiradas { get; set; } = [];
}

public sealed class CriarAutorizacaoRetiradaRequest
{
    public byte TipoAutorizacao { get; set; }
    public ulong? IdGuardaEncomenda { get; set; }
    public uint IdVinculoConcedente { get; set; }
    public uint? IdPessoaTerceiro { get; set; }
    public string NomeTerceiro { get; set; } = "";
    public DateTime? DataValidade { get; set; }
}

/// <summary>Várias autorizações pontuais (uma por encomenda) em operação atômica.</summary>
public sealed class CriarAutorizacoesPontuaisRetiradaRequest
{
    public uint IdVinculoConcedente { get; set; }
    public uint? IdPessoaTerceiro { get; set; }
    public string NomeTerceiro { get; set; } = "";
    public List<ulong> IdsGuardaEncomenda { get; set; } = new();
}

public sealed class EncomendaAutorizacaoVigenteResumoDto
{
    public ulong IdReferencia { get; set; }
    public byte Tipo { get; set; }
    public string NomeAutorizado { get; set; } = "";
}

public class GuardaEncomendaResumoDto
{
    public ulong IdGuardaEncomenda { get; set; }
    public string? CodigoEncomenda { get; set; }
    public byte? Situacao { get; set; }
    public uint? IdUnidade { get; set; }
    public uint? IdVinculoDestinatario { get; set; }
    public DateTime? DataHoraEntrada { get; set; }
    public DateTime? DataHoraRetirada { get; set; }
    public string? Transportadora { get; set; }
    public string? CodigoRastreio { get; set; }
    public uint? IdLocal { get; set; }
    public string? RotuloLocalArmazenamento { get; set; }
    public bool PossuiPassaporteDigitalAtivo { get; set; }
    public ulong? IdPassaporteRetiradaAtivo { get; set; }
    public IReadOnlyList<EncomendaAutorizacaoVigenteResumoDto> AutorizacoesVigentes { get; set; } = [];
}

public sealed class GuardaEncomendaDetalheDto : GuardaEncomendaResumoDto
{
    public string? ChaveFotoEncomenda { get; set; }
    public byte? TipoRetirante { get; set; }
    public string? NomeRetirante { get; set; }
    public string? DocumentoRetirante { get; set; }
    public byte? MetodoValidacao { get; set; }
    public ulong? IdAutorizacaoRetirada { get; set; }
    public uint? IdPessoaEntrada { get; set; }
    public uint? IdPessoaFuncionarioRetirada { get; set; }
}

public sealed class EncomendaEventoDto
{
    public ulong IdEncomendaEvento { get; set; }
    public string? TipoEvento { get; set; }
    public DateTime? DataHoraEvento { get; set; }
    public uint? IdPessoaAtor { get; set; }
    public uint? IdVinculoAtor { get; set; }
    public string? Detalhe { get; set; }
    /// <summary>Nome do ator (pessoa ou vínculo), preenchido em consultas agregadas.</summary>
    public string? NomeResponsavel { get; set; }
}

public sealed class MoradorUnidadeLookupDto
{
    public uint IdVinculo { get; set; }
    public uint IdPessoa { get; set; }
    public string? Nome { get; set; }
}

public sealed class MoradorEncomendaContagensDto
{
    public int Pendentes { get; set; }
    public int Retiradas { get; set; }
}

public sealed class PortariaEncomendaContagensDto
{
    public int Pendentes { get; set; }
}

/// <summary>Item de busca para seleção de pessoa em autorização permanente de retirada.</summary>
public sealed class PessoaAutorizacaoRetiradaLookupDto
{
    public uint IdPessoa { get; set; }
    public string Nome { get; set; } = "";
    public string? IdentificacaoSecundaria { get; set; }
}

public sealed class MoradorAutorizacaoDetalheDto
{
    public ulong IdAutorizacaoReferencia { get; set; }
    public byte TipoAutorizacao { get; set; }
    public uint IdVinculoConcedente { get; set; }
    public uint? IdPessoaTerceiro { get; set; }
    public string? NomeTerceiro { get; set; }
    public byte? SituacaoAgregada { get; set; }
    public DateTime? DataCriacao { get; set; }
    public DateTime? DataValidade { get; set; }
    public DateTime? DataRevogacao { get; set; }
    public uint? IdPessoaCriador { get; set; }
    public bool PodeEditar { get; set; }
    public bool NomeTerceiroBloqueado { get; set; }
    public IReadOnlyList<ulong> IdsAutorizacaoAtivasPassaporte { get; set; } = [];
    public IReadOnlyList<AutorizacaoEncomendaVinculoMoradorDto> Encomendas { get; set; } = [];
    public IReadOnlyList<EncomendaEventoDto> Historico { get; set; } = [];
}

public sealed class AutorizacaoEncomendaVinculoMoradorDto
{
    public ulong? IdAutorizacaoRetirada { get; set; }
    public ulong IdGuardaEncomenda { get; set; }
    public string? CodigoEncomenda { get; set; }
    public byte? SituacaoAutorizacao { get; set; }
    public byte? SituacaoEncomenda { get; set; }
    public bool BloqueadaParaEdicao { get; set; }
}

public sealed class EditarAutorizacaoPontualRetiradaRequest
{
    public ulong IdAutorizacaoReferencia { get; set; }
    public string? NomeTerceiro { get; set; }
    public List<ulong> IdsGuardaEncomenda { get; set; } = new();
}

public sealed class EditarAutorizacaoPermanenteRequest
{
    public DateTime? DataValidade { get; set; }
    public bool SemDataTermino { get; set; }
}