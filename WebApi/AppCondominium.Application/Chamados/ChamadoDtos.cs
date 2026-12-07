namespace AppCondominium.Application.Chamados;

public class ChamadoResumoDto
{
    public ulong IdChamado { get; set; }
    public string Protocolo { get; set; } = string.Empty;
    public string Assunto { get; set; } = string.Empty;
    /// <summary>Nome do autor (solicitante). Preenchido apenas na listagem administrativa.</summary>
    public string? SolicitanteNome { get; set; }
    public string CategoriaNome { get; set; } = string.Empty;
    public byte Situacao { get; set; }
    public byte Visibilidade { get; set; }
    public DateTime DataHoraAbertura { get; set; }
    public DateTime DataHoraUltimaMovimentacao { get; set; }
    public bool ReaberturaPendente { get; set; }
    public bool Seguindo { get; set; }
    public bool EhAutor { get; set; }
    public string? LocalProblema { get; set; }
}

public sealed class ChamadoDetalheDto : ChamadoResumoDto
{
    public string Descricao { get; set; } = string.Empty;
    public uint IdCategoriaChamado { get; set; }
    public uint? IdUnidade { get; set; }
    public uint? IdBloco { get; set; }
    public string? UnidadeExibicao { get; set; }
    public string? BlocoNome { get; set; }
    public bool AbertoPelaAdministracao { get; set; }
    public ulong? IdChamadoHistoricoReaberturaPendente { get; set; }
    public ChamadoAutorDto? Autor { get; set; }
    public IReadOnlyList<ChamadoHistoricoItemDto> Historico { get; set; } = [];
    public ChamadoAcoesDto Acoes { get; set; } = new();
}

public sealed class ChamadoAutorDto
{
    public uint IdPessoa { get; set; }
    public string Nome { get; set; } = string.Empty;
    public uint IdVinculo { get; set; }
    public string? UnidadeExibicao { get; set; }
}

public sealed class ChamadoAcoesDto
{
    public bool PodeCancelar { get; set; }
    public bool PodeComplementar { get; set; }
    public bool PodeConfirmarRecebimento { get; set; }
    public bool PodeAtualizarAdmin { get; set; }
    public bool PodeAlterarVisibilidade { get; set; }
    public bool PodeFinalizar { get; set; }
    public bool PodeCancelarAdmin { get; set; }
    public bool PodeSeguir { get; set; }
    public bool PodeDeixarDeSeguir { get; set; }
    public bool PodeSolicitarReabertura { get; set; }
    public bool PodeDecidirReabertura { get; set; }
}

public sealed class ChamadoHistoricoItemDto
{
    public ulong IdChamadoHistorico { get; set; }
    public string TipoHistorico { get; set; } = string.Empty;
    public DateTime DataHora { get; set; }
    public string? Conteudo { get; set; }
    public byte? SituacaoAnterior { get; set; }
    public byte? SituacaoNova { get; set; }
    public byte? VisibilidadeAnterior { get; set; }
    public byte? VisibilidadeNova { get; set; }
    public string? AtorExibicao { get; set; }
    public bool AtorEhAdministracao { get; set; }
    public IReadOnlyList<ChamadoAnexoDto> Anexos { get; set; } = [];
}

public sealed class ChamadoAnexoDto
{
    public ulong IdChamadoAnexo { get; set; }
    public ushort Ordem { get; set; }
}

public sealed class AbrirChamadoMoradorRequest
{
    public uint IdCategoriaChamado { get; set; }
    public string Assunto { get; set; } = string.Empty;
    public string Descricao { get; set; } = string.Empty;
    public string LocalProblema { get; set; } = string.Empty;
    public byte Visibilidade { get; set; }
    public uint IdVinculoAutor { get; set; }
}

public sealed class AbrirChamadoAdminRequest
{
    public uint IdCategoriaChamado { get; set; }
    public string Assunto { get; set; } = string.Empty;
    public string Descricao { get; set; } = string.Empty;
    public string LocalProblema { get; set; } = string.Empty;
    public byte Visibilidade { get; set; }
    public uint IdVinculoAutor { get; set; }
    public uint? IdUnidade { get; set; }
    public uint? IdBloco { get; set; }
}

public sealed class ChamadoMensagemRequest
{
    public string Mensagem { get; set; } = string.Empty;
}

public sealed class ChamadoAlterarVisibilidadeRequest
{
    public byte Visibilidade { get; set; }
}

public sealed class ChamadoCancelarAdminRequest
{
    public string Justificativa { get; set; } = string.Empty;
}

public sealed class ChamadoReaberturaDecisaoRequest
{
    public string? Justificativa { get; set; }
}

public sealed class ChamadoFiltroAdminDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Protocolo { get; set; }
    /// <summary>Filtra pelo autor do chamado (IdPessoaAutor), não por quem registrou.</summary>
    public uint? IdPessoaAutor { get; set; }
    public uint? IdCategoriaChamado { get; set; }
    public byte? Situacao { get; set; }
    public DateTime? PeriodoDe { get; set; }
    public DateTime? PeriodoAte { get; set; }
    public uint? IdBloco { get; set; }
    public uint? IdUnidade { get; set; }
    public bool? ReaberturaPendente { get; set; }
}

public sealed class ChamadoOpcoesVisibilidadeDto
{
    public bool PodePrivado { get; set; } = true;
    public bool PodePublicoBloco { get; set; }
    public bool PodePublicoCondominio { get; set; } = true;
    public uint? IdBlocoPadrao { get; set; }
}

/// <summary>Opção da combobox Solicitante (abertura administrativa).</summary>
public sealed class ChamadoSolicitanteOpcaoDto
{
    public uint IdVinculo { get; set; }
    public uint IdPessoa { get; set; }
    public string Nome { get; set; } = string.Empty;
    /// <summary>Papel, bloco e unidade — segunda linha da UI.</summary>
    public string? LinhaSecundaria { get; set; }
}

public sealed class ChamadoNotificacaoDestinatariosDto
{
    public IReadOnlyList<uint> IdPerfis { get; set; } = [];
    public IReadOnlyList<uint> IdPessoas { get; set; } = [];
    /// <summary>Nomes das pessoas configuradas (reconstrução da UI sem busca heurística).</summary>
    public IReadOnlyList<ChamadoNotificacaoCandidatoDto> Pessoas { get; set; } = [];
}

public sealed class ChamadoNotificacaoCandidatoDto
{
    public uint IdPessoa { get; set; }
    public string Nome { get; set; } = string.Empty;
    /// <summary>Papel e unidade — segunda linha em listagens/combobox.</summary>
    public string? LinhaSecundaria { get; set; }
}

public sealed class ChamadoAberturaResultDto
{
    public ulong IdChamado { get; set; }
    public string Protocolo { get; set; } = string.Empty;
    public ulong IdChamadoHistorico { get; set; }
}

public sealed class ChamadoHistoricoCriadoDto
{
    public ulong IdChamadoHistorico { get; set; }
}

public sealed class ArquivoChamadoEntrada
{
    public Stream Conteudo { get; set; } = Stream.Null;
    public string ContentType { get; set; } = string.Empty;
    public long Tamanho { get; set; }
}