using System.Net;
using Microsoft.Extensions.Configuration;

namespace AppCondominium.Infrastructure.Auditing;

public static class AuditoriaIpResolver
{
    public static string? Resolver(IPAddress? remoto, IPAddress? aposForwarded, IConfiguration? config)
    {
        if (remoto == null)
            return null;

        if (remoto.IsIPv4MappedToIPv6)
            remoto = remoto.MapToIPv4();

        if (!ConexaoDeProxyAutorizado(remoto, config))
            return Normalizar(remoto);

        var processado = aposForwarded ?? remoto;
        return Normalizar(processado);
    }

    public static bool ConexaoDeProxyAutorizado(IPAddress remoto, IConfiguration? config)
    {
        if (config == null)
            return false;

        foreach (var raw in config.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [])
        {
            if (IPAddress.TryParse(raw, out var proxy))
            {
                if (proxy.IsIPv4MappedToIPv6)
                    proxy = proxy.MapToIPv4();
                if (proxy.Equals(remoto))
                    return true;
            }
        }

        return false;
    }

    public static string? Normalizar(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
            ip = ip.MapToIPv4();
        var texto = ip.ToString();
        return texto.Length is > 0 and <= 45 ? texto : null;
    }

    /// <summary>Ignora cabeçalhos encaminhados quando a conexão não veio de proxy autorizado.</summary>
    public static string? ResolverIgnorandoCabecalhosNaoConfiaveis(
        IPAddress? remoto,
        string? xForwardedFor,
        IConfiguration? config)
    {
        _ = xForwardedFor;
        return Resolver(remoto, remoto, config);
    }
}
