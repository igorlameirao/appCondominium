namespace AppCondominium.Application.Banners;

public class AppBannerListItemDto
{
    public uint IdBanner { get; init; }
    public byte Situacao { get; init; }
    public byte Formato { get; init; }
    public string Titulo { get; init; } = "";
    public byte CodigoCategoria { get; init; }
    public DateTime DataInicio { get; init; }
    public DateTime? DataFim { get; init; }
    public int OrdemPrioridade { get; init; }
    public bool TemImagemLateral { get; init; }
    public bool TemArteCompleta { get; init; }
    public uint VersaoConteudo { get; init; }
    public byte EstiloVisual { get; init; }
    public string? CodigoIcone { get; init; }
    public string? CorDestaque { get; init; }
}

public sealed class AppBannerDetalheDto : AppBannerListItemDto
{
    public string? Subtitulo { get; init; }
    public string? RotuloAcao { get; init; }
    public string? DescricaoCompleta { get; init; }
    public byte EstiloVisual { get; init; }
    public string? CodigoIcone { get; init; }
    public string? CorDestaque { get; init; }
    public string? ModeloTemplateId { get; init; }
    public string? EnquadramentoImagemJson { get; init; }
    public byte TipoDestino { get; init; }
    public string? DestinoPayload { get; init; }
    public bool SegmentacaoAtiva { get; init; }
    public string? PublicoAlvoPapeisJson { get; init; }
    public string? PublicoAlvoPerfisJson { get; init; }
    public bool NotificarPush { get; init; }
    public bool NotificarEmail { get; init; }
    public string? NotificacaoTitulo { get; init; }
    public string? NotificacaoMensagem { get; init; }
    public uint? IdBannerOrigem { get; init; }
}

public sealed class AppBannerSalvarRequest
{
    public byte Formato { get; set; }
    public string Titulo { get; set; } = "";
    public string? Subtitulo { get; set; }
    public string? RotuloAcao { get; set; }
    public string? DescricaoCompleta { get; set; }
    public byte CodigoCategoria { get; set; }
    public byte EstiloVisual { get; set; } = 1;
    public string? CodigoIcone { get; set; }
    public string? CorDestaque { get; set; }
    public string? ModeloTemplateId { get; set; }
    public string? EnquadramentoImagemJson { get; set; }
    public DateTime DataInicio { get; set; }
    public DateTime? DataFim { get; set; }
    public byte TipoDestino { get; set; } = 1;
    public string? DestinoPayload { get; set; }
    public bool SegmentacaoAtiva { get; set; }
    public string? PublicoAlvoPapeisJson { get; set; }
    public string? PublicoAlvoPerfisJson { get; set; }
    public bool NotificarPush { get; set; }
    public bool NotificarEmail { get; set; }
    public string? NotificacaoTitulo { get; set; }
    public string? NotificacaoMensagem { get; set; }
    public Guid? UploadSessaoGuid { get; set; }
    public bool ConfirmarChavesStaging { get; set; }
}

public sealed class AppBannerOrdenacaoItem
{
    public uint IdBanner { get; set; }
    public int OrdemPrioridade { get; set; }
}

public sealed class AppBannerAtivoDto
{
    public uint IdBanner { get; init; }
    public byte Formato { get; init; }
    public string Titulo { get; init; } = "";
    public string? Subtitulo { get; init; }
    public string? RotuloAcao { get; init; }
    public string? DescricaoCompleta { get; init; }
    public byte CodigoCategoria { get; init; }
    public byte EstiloVisual { get; init; }
    public string? CodigoIcone { get; init; }
    public string? CorDestaque { get; init; }
    public string? ModeloTemplateId { get; init; }
    public string? EnquadramentoImagemJson { get; init; }
    public DateTime DataInicio { get; init; }
    public DateTime? DataFim { get; init; }
    public int OrdemPrioridade { get; init; }
    public uint VersaoConteudo { get; init; }
    public byte TipoDestino { get; init; }
    public string? DestinoPayload { get; init; }
    public bool TemImagemLateral { get; init; }
    public bool TemArteCompleta { get; init; }
    /// <summary>Identidade do objeto S3 da mídia lateral (GUID da versão); inalterada em edits só textuais.</summary>
    public string? MidiaLateralObjectId { get; init; }
    /// <summary>Identidade do objeto S3 da arte completa (GUID da versão).</summary>
    public string? MidiaArteObjectId { get; init; }
}

public sealed class AppBannerAtivosMoradorResposta
{
    public ulong Revision { get; init; }
    public IReadOnlyList<AppBannerAtivoDto> Itens { get; init; } = [];
}

public sealed class AppBannerListarFiltro
{
    public byte? Situacao { get; set; }
    public bool IncluirArquivados { get; set; }
    public string? Busca { get; set; }
    public int Pagina { get; set; } = 1;
    public int TamanhoPagina { get; set; } = 20;
}

public sealed class AppBannerListarResultado
{
    public IReadOnlyList<AppBannerListItemDto> Itens { get; init; } = [];
    public int Total { get; init; }
    public int Pagina { get; init; }
    public int TamanhoPagina { get; init; }
}