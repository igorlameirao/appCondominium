namespace AppCondominium.Domain.Banners;

public static class AppBannerSituacao
{
    public const byte Agendado = 1;
    public const byte Vigente = 2;
    public const byte Inativo = 3;
    public const byte Arquivado = 4;
}

public static class AppBannerFormato
{
    public const byte ModeloPronto = 1;
    public const byte FotoPersonalizada = 2;
    public const byte ArteCompleta = 3;
}

public static class AppBannerCategoria
{
    public const byte Comunicado = 1;
    public const byte Assembleia = 2;
    public const byte Manutencao = 3;
    public const byte Eventos = 4;
    public const byte Atencao = 5;
    public const byte Seguranca = 6;
    public const byte AreaLazer = 7;
    public const byte Personalizado = 8;
}

public static class AppBannerEstiloVisual
{
    public const byte Classico = 1;
    public const byte Clean = 2;
    public const byte Moderno = 3;
}

public static class AppBannerTipoDestino
{
    public const byte Nenhuma = 1;
    public const byte Detalhes = 2;
    public const byte AmpliarImagem = 3;
    public const byte RotaInterna = 4;
    public const byte LinkExterno = 5;
}

public static class AppBannerNotificacao
{
    public const string CodigoPreferencia = "BANNER_DESTAQUES";
    public const string CodigoEvento = "BANNER_DESTAQUE_PUBLICADO";
}

public static class AppBannerLimites
{
    public const int MaxVigentesSimultaneos = 10;
    public const int TituloMax = 120;
    public const int SubtituloMax = 255;
    public const int RotuloAcaoMax = 60;
    public const int NotificacaoTituloMax = 120;
    public const int NotificacaoMensagemMax = 500;
    public static readonly TimeSpan VigenciaPadrao = TimeSpan.FromDays(7);
}