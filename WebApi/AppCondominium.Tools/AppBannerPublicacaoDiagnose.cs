using AppCondominium.Infrastructure.Services.Banner;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

internal static class AppBannerPublicacaoDiagnose
{
    public static Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct) =>
        AppBannerPublicacaoE2eProbe.RunAsync(services, logger, ct);
}