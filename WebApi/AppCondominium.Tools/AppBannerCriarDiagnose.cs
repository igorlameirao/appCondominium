using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Banners;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

/// <summary>Reproduz CriarAsync no MySQL/S3 reais e reporta exceção raiz (sem commit de dados — rollback manual se falhar após insert).</summary>
internal static class AppBannerCriarDiagnose
{
    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var tenant = sp.GetRequiredService<ICondominioContext>();
        var svc = sp.GetRequiredService<IAppBannerService>();

        if (!db.Database.IsMySql())
        {
            logger.LogError("Diagnóstico exige MySQL (Pomelo).");
            return 1;
        }

        var idCondo = await db.Condominio.IgnoreQueryFilters().AsNoTracking().OrderBy(c => c.IdCondominio)
            .Select(c => c.IdCondominio!.Value).FirstAsync(ct);
        tenant.SetCondominio(idCondo);
        var idPessoa = await db.Pessoa.AsNoTracking().OrderBy(p => p.IdPessoa).Select(p => p.IdPessoa!.Value).FirstAsync(ct);

        var antes = await db.AppBanner.AsNoTracking().CountAsync(b => b.IdCondominio == idCondo, ct);
        logger.LogInformation("Condomínio {Condo}, pessoa {Pessoa}, banners antes={Antes}", idCondo, idPessoa, antes);

        var req = new AppBannerSalvarRequest
        {
            Titulo = $"Diag banner {DateTime.UtcNow:yyyyMMddHHmmss}",
            Formato = AppBannerFormato.ModeloPronto,
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddDays(2),
            DataFim = DateTime.UtcNow.AddDays(9),
            TipoDestino = AppBannerTipoDestino.LinkExterno,
            DestinoPayload = "https://example.com/diag",
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
        };

        try
        {
            var det = await svc.CriarAsync(idCondo, idPessoa, req, ct);
            logger.LogInformation("CriarAsync OK IdBanner={Id}", det.IdBanner);
            await svc.ExcluirDefinitivoAsync(idCondo, det.IdBanner, ct);
            logger.LogInformation("Limpeza: banner de diagnóstico removido.");
            return 0;
        }
        catch (Exception ex)
        {
            var root = ex;
            while (root.InnerException != null)
                root = root.InnerException;
            logger.LogError(ex, "CriarAsync FALHOU. Raiz: {Tipo} — {Msg}", root.GetType().FullName, root.Message);

            var depois = await db.AppBanner.AsNoTracking().CountAsync(b => b.IdCondominio == idCondo, ct);
            logger.LogInformation("Banners depois={Depois} (antes={Antes}) → insert {Status}",
                depois, antes, depois > antes ? "PROVAVELMENTE COMMITOU" : "NÃO persistiu");
            return 2;
        }
    }
}