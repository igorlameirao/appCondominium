namespace AppCondominium.Application.Banners;

public static class AppBannerCategoriaRotulos
{
    public static string Resolver(byte codigo) => codigo switch
    {
        1 => "Comunicado",
        2 => "Assembleia",
        3 => "Manutenção",
        4 => "Eventos",
        5 => "Atenção",
        6 => "Segurança",
        7 => "Área de lazer",
        8 => "Personalizado",
        _ => "Destaque",
    };
}