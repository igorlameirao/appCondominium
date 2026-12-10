using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Banner;

/// <summary>Prova de publicação integral (S3 staging → RDS → promoção → leitura → notificações → limpeza).</summary>
public static class AppBannerPublicacaoE2eProbe
{
    private static readonly byte[] PngMinimo =
    [
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
        0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
        0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
        0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
        0x42, 0x60, 0x82,
    ];

    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var tenant = sp.GetRequiredService<ICondominioContext>();
        var svc = sp.GetRequiredService<IAppBannerService>();
        var arquivos = sp.GetRequiredService<IArquivoStorage>();
        var chaves = sp.GetRequiredService<StorageObjectKeyBuilder>();
        var dispatcher = sp.GetRequiredService<BannerNotificacaoDispatcher>();

        if (!db.Database.IsMySql())
        {
            logger.LogError("E2E exige MySQL.");
            return 1;
        }

        var idCondo = await db.Condominio.IgnoreQueryFilters().AsNoTracking().OrderBy(c => c.IdCondominio)
            .Select(c => c.IdCondominio!.Value).FirstAsync(ct);
        tenant.SetCondominio(idCondo);

        var idCriador = await db.Pessoa.AsNoTracking().OrderBy(p => p.IdPessoa).Select(p => p.IdPessoa!.Value)
            .FirstAsync(ct);

        var idDestinoTeste = await ResolverPessoaDestinoTesteAsync(db, idCondo, ct);
        logger.LogInformation(
            "Tenant={Condo}, criador={Criador}, destino teste notificação={Destino}",
            idCondo, idCriador, idDestinoTeste?.ToString() ?? "(nenhum com e-mail)");

        var sessao = Guid.NewGuid();
        var staging = chaves.BannerUploadStaging(idCondo, sessao, "lateral");
        string? chavePublicada = null;
        uint? idBanner = null;
        var chavesEmailTeste = new List<string>();

        try
        {
            await using (var upload = new MemoryStream(PngMinimo, writable: false))
                await arquivos.SalvarSubstituindoAsync(staging, upload, "image/png", ct);
            if (!await arquivos.ExisteAsync(staging, ct))
            {
                logger.LogError("Falha: staging S3 não encontrado após upload ({Chave}).", staging);
                return 2;
            }

            logger.LogInformation("OK staging S3 ({Bytes} bytes) → {Chave}", PngMinimo.Length, staging);

            var agora = DateTime.UtcNow.AddMinutes(-1);
            var req = new AppBannerSalvarRequest
            {
                Titulo = $"E2E banner {DateTime.UtcNow:yyyyMMddHHmmss}",
                Formato = AppBannerFormato.FotoPersonalizada,
                CodigoCategoria = 1,
                DataInicio = agora,
                DataFim = agora.AddDays(7),
                TipoDestino = AppBannerTipoDestino.Nenhuma,
                SegmentacaoAtiva = false,
                PublicoAlvoPapeisJson = "[]",
                PublicoAlvoPerfisJson = "[]",
                UploadSessaoGuid = sessao,
                NotificarPush = true,
                NotificarEmail = true,
            };

            var detalhe = await svc.CriarAsync(idCondo, idCriador, req, ct);
            idBanner = detalhe.IdBanner;

            var entity = await db.AppBanner.AsNoTracking()
                .FirstAsync(b => b.IdCondominio == idCondo && b.IdBanner == idBanner, ct);
            chavePublicada = entity.ChaveImagemLateral;

            if (string.IsNullOrEmpty(chavePublicada))
            {
                logger.LogError("Falha: ChaveImagemLateral vazia após CriarAsync.");
                return 3;
            }

            if (await arquivos.ExisteAsync(staging, ct))
            {
                logger.LogError("Falha: objeto staging ainda presente após promoção.");
                return 4;
            }

            logger.LogInformation(
                "OK MySQL IdBanner={Id}, promoção S3 → {ChavePublicada}",
                idBanner, chavePublicada);

            var objeto = await arquivos.AbrirAsync(chavePublicada, ct);
            if (objeto is null)
            {
                logger.LogError("Falha: não foi possível abrir imagem publicada.");
                return 5;
            }

            await using (objeto.Conteudo)
            {
                using var ms = new MemoryStream();
                await objeto.Conteudo.CopyToAsync(ms, ct);
                if (ms.Length < PngMinimo.Length)
                {
                    logger.LogError("Falha: imagem publicada com {Len} bytes (esperado ≥ {Esp}).", ms.Length, PngMinimo.Length);
                    return 6;
                }
            }

            logger.LogInformation("OK leitura S3 da imagem publicada ({Tipo}).", objeto.ContentType);

            var bannerTracked = await db.AppBanner
                .FirstAsync(b => b.IdCondominio == idCondo && b.IdBanner == idBanner, ct);
            await dispatcher.DispararPrimeiraVigenciaAsync(bannerTracked, ct);

            var emailRows = await db.EmailQueues.AsNoTracking()
                .Where(q => q.ChaveIdempotencia != null && q.ChaveIdempotencia.StartsWith($"BANNER|{idBanner}|E|"))
                .Select(q => new { q.ChaveIdempotencia, q.Destinatario, q.Status })
                .ToListAsync(ct);

            foreach (var row in emailRows)
            {
                chavesEmailTeste.Add(row.ChaveIdempotencia!);
                logger.LogInformation("OK e-mail enfileirado {Chave} → {Dest} status={Status}",
                    row.ChaveIdempotencia, row.Destinatario, row.Status);
            }

            if (emailRows.Count == 0)
                logger.LogWarning(
                    "E-mail: nenhuma entrada em emailqueue (sem destinatário elegível com e-mail/preferência?).");

            var pushDispositivos = idDestinoTeste is uint pessoaDest
                ? await db.PessoaDispositivoPush.AsNoTracking()
                    .CountAsync(d => d.IdPessoa == pessoaDest && d.Situacao == PessoaDispositivoPushSituacao.Ativo, ct)
                : 0;
            logger.LogInformation(
                "Push: tentativa FCM para {Qtd} dispositivo(s) ativos da pessoa teste.",
                pushDispositivos);

            return 0;
        }
        catch (Exception ex)
        {
            var root = ex;
            while (root.InnerException != null)
                root = root.InnerException;
            logger.LogError(ex, "Publicação integral FALHOU. Raiz: {Tipo} — {Msg}", root.GetType().Name, root.Message);
            return 10;
        }
        finally
        {
            await LimparAsync(db, arquivos, idCondo, idBanner, chavePublicada, staging, chavesEmailTeste, logger, ct);
        }
    }

    private static async Task<uint?> ResolverPessoaDestinoTesteAsync(AppDbContext db, uint idCondo, CancellationToken ct)
    {
        if (uint.TryParse(Environment.GetEnvironmentVariable("APP_BANNER_TEST_PESSOA"), out var fixo) && fixo > 0)
            return fixo;

        return await (
            from v in db.PessoaVinculo.AsNoTracking()
            join pf in db.Pessoafisica.AsNoTracking() on v.IdPessoa equals pf.IdPessoa
            where v.IdCondominio == idCondo && pf.Email != null && pf.Email != ""
            orderby v.IdPessoa
            select v.IdPessoa
        ).FirstOrDefaultAsync(ct);
    }

    private static async Task LimparAsync(
        AppDbContext db,
        IArquivoStorage arquivos,
        uint idCondo,
        uint? idBanner,
        string? chavePublicada,
        string staging,
        List<string> chavesEmail,
        ILogger logger,
        CancellationToken ct)
    {
        foreach (var chave in chavesEmail)
        {
            var fila = await db.EmailQueues.FirstOrDefaultAsync(q => q.ChaveIdempotencia == chave, ct);
            if (fila != null)
            {
                db.EmailQueues.Remove(fila);
                logger.LogInformation("Limpeza: emailqueue {Chave} removido.", chave);
            }
        }

        if (idBanner is uint id)
        {
            var banner = await db.AppBanner.IgnoreQueryFilters()
                .FirstOrDefaultAsync(b => b.IdCondominio == idCondo && b.IdBanner == id, ct);
            if (banner != null)
            {
                db.AppBanner.Remove(banner);
                logger.LogInformation("Limpeza: AppBanner {Id} removido.", id);
            }
        }

        await db.SaveChangesAsync(ct);

        if (!string.IsNullOrEmpty(chavePublicada))
        {
            try
            {
                await arquivos.ExcluirAsync(chavePublicada, ct);
                logger.LogInformation("Limpeza: S3 publicado {Chave}.", chavePublicada);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Limpeza S3 publicado falhou.");
            }
        }

        try
        {
            if (await arquivos.ExisteAsync(staging, ct))
            {
                await arquivos.ExcluirAsync(staging, ct);
                logger.LogInformation("Limpeza: staging residual {Chave}.", staging);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Limpeza staging falhou.");
        }
    }
}