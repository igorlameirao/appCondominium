namespace AppCondominium.Domain.Entities;

public class AppBanner
{
    public uint? IdBanner { get; set; }
    public uint? IdCondominio { get; set; }
    public byte Situacao { get; set; }
    public byte Formato { get; set; }
    public string Titulo { get; set; } = string.Empty;
    public string? Subtitulo { get; set; }
    public string? RotuloAcao { get; set; }
    public string? DescricaoCompleta { get; set; }
    public byte CodigoCategoria { get; set; }
    public byte EstiloVisual { get; set; } = 1;
    public string? CodigoIcone { get; set; }
    public string? CorDestaque { get; set; }
    public string? ModeloTemplateId { get; set; }
    public string? ChaveImagemLateral { get; set; }
    public string? ChaveArteCompleta { get; set; }
    public string? EnquadramentoImagemJson { get; set; }
    public DateTime DataInicio { get; set; }
    public DateTime? DataFim { get; set; }
    public int OrdemPrioridade { get; set; } = 100;
    public uint VersaoConteudo { get; set; } = 1;
    public byte TipoDestino { get; set; } = 1;
    public string? DestinoPayload { get; set; }
    public bool SegmentacaoAtiva { get; set; }
    public string? PublicoAlvoPapeisJson { get; set; }
    public string? PublicoAlvoPerfisJson { get; set; }
    public bool NotificarPush { get; set; }
    public bool NotificarEmail { get; set; }
    public string? NotificacaoTitulo { get; set; }
    public string? NotificacaoMensagem { get; set; }
    public DateTime? PrimeiraVigenciaNotificacaoEm { get; set; }
    public uint? IdBannerOrigem { get; set; }
    public uint? IdPessoaCriador { get; set; }
    public DateTime DataHoraCriacao { get; set; }
    public uint? IdPessoaAtualizador { get; set; }
    public DateTime? DataHoraAtualizacao { get; set; }
    public DateTime? DataHoraPrimeiraVigencia { get; set; }
    public DateTime? DataHoraArquivamento { get; set; }
}