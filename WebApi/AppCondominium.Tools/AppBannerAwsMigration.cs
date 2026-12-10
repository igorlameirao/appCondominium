using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

public static class AppBannerAwsMigration
{
    private const string CreateSql = """
        CREATE TABLE IF NOT EXISTS `AppBanner` (
          `IdBanner` int unsigned NOT NULL AUTO_INCREMENT,
          `IdCondominio` int unsigned NOT NULL,
          `Situacao` tinyint unsigned NOT NULL DEFAULT 1,
          `Formato` tinyint unsigned NOT NULL,
          `Titulo` varchar(120) NOT NULL,
          `Subtitulo` varchar(255) DEFAULT NULL,
          `RotuloAcao` varchar(60) DEFAULT NULL,
          `DescricaoCompleta` text,
          `CodigoCategoria` tinyint unsigned NOT NULL,
          `EstiloVisual` tinyint unsigned NOT NULL DEFAULT 1,
          `CodigoIcone` varchar(60) DEFAULT NULL,
          `CorDestaque` char(7) DEFAULT NULL,
          `ModeloTemplateId` varchar(40) DEFAULT NULL,
          `ChaveImagemLateral` varchar(512) DEFAULT NULL,
          `ChaveArteCompleta` varchar(512) DEFAULT NULL,
          `EnquadramentoImagemJson` json DEFAULT NULL,
          `DataInicio` datetime(3) NOT NULL,
          `DataFim` datetime(3) DEFAULT NULL,
          `OrdemPrioridade` int NOT NULL DEFAULT 100,
          `VersaoConteudo` int unsigned NOT NULL DEFAULT 1,
          `TipoDestino` tinyint unsigned NOT NULL DEFAULT 1,
          `DestinoPayload` json DEFAULT NULL,
          `SegmentacaoAtiva` tinyint(1) NOT NULL DEFAULT 0,
          `PublicoAlvoPapeisJson` json DEFAULT NULL,
          `PublicoAlvoPerfisJson` json DEFAULT NULL,
          `NotificarPush` tinyint(1) NOT NULL DEFAULT 0,
          `NotificarEmail` tinyint(1) NOT NULL DEFAULT 0,
          `NotificacaoTitulo` varchar(120) DEFAULT NULL,
          `NotificacaoMensagem` varchar(500) DEFAULT NULL,
          `PrimeiraVigenciaNotificacaoEm` datetime(3) DEFAULT NULL,
          `IdBannerOrigem` int unsigned DEFAULT NULL,
          `IdPessoaCriador` int unsigned NOT NULL,
          `DataHoraCriacao` datetime(3) NOT NULL,
          `IdPessoaAtualizador` int unsigned DEFAULT NULL,
          `DataHoraAtualizacao` datetime(3) DEFAULT NULL,
          `DataHoraPrimeiraVigencia` datetime(3) DEFAULT NULL,
          `DataHoraArquivamento` datetime(3) DEFAULT NULL,
          PRIMARY KEY (`IdBanner`),
          UNIQUE KEY `uq_AppBanner_IdCondominio` (`IdBanner`,`IdCondominio`),
          KEY `idx_AppBanner_Listagem` (`IdCondominio`,`Situacao`,`OrdemPrioridade`,`DataInicio`),
          KEY `idx_AppBanner_Vigencia` (`IdCondominio`,`Situacao`,`DataInicio`,`DataFim`),
          KEY `idx_AppBanner_Agendado` (`Situacao`,`DataInicio`),
          KEY `idx_AppBanner_Notificacao` (`Situacao`,`PrimeiraVigenciaNotificacaoEm`,`DataInicio`),
          CONSTRAINT `fk_AppBanner_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
          CONSTRAINT `fk_AppBanner_IdPessoaCriador` FOREIGN KEY (`IdPessoaCriador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
          CONSTRAINT `fk_AppBanner_IdPessoaAtualizador` FOREIGN KEY (`IdPessoaAtualizador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
          CONSTRAINT `fk_AppBanner_IdBannerOrigem` FOREIGN KEY (`IdBannerOrigem`, `IdCondominio`) REFERENCES `AppBanner` (`IdBanner`, `IdCondominio`) ON UPDATE RESTRICT ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        """;

    private const string ContarOrigemInvalidaSql = """
        SELECT COUNT(*) AS Value
        FROM `AppBanner` b
        LEFT JOIN `AppBanner` o ON o.`IdBanner` = b.`IdBannerOrigem` AND o.`IdCondominio` = b.`IdCondominio`
        WHERE b.`IdBannerOrigem` IS NOT NULL AND o.`IdBanner` IS NULL
        """;

    private const string HigienizarOrigemSql = """
        UPDATE `AppBanner` b
        LEFT JOIN `AppBanner` o ON o.`IdBanner` = b.`IdBannerOrigem` AND o.`IdCondominio` = b.`IdCondominio`
        SET b.`IdBannerOrigem` = NULL
        WHERE b.`IdBannerOrigem` IS NOT NULL AND o.`IdBanner` IS NULL
        """;

    private const string AddFkOrigemSql = """
        ALTER TABLE `AppBanner`
          ADD CONSTRAINT `fk_AppBanner_IdBannerOrigem`
          FOREIGN KEY (`IdBannerOrigem`, `IdCondominio`)
          REFERENCES `AppBanner` (`IdBanner`, `IdCondominio`)
          ON UPDATE RESTRICT ON DELETE RESTRICT
        """;

    private const string CreateSyncRevisionSql = """
        CREATE TABLE IF NOT EXISTS `CondominioAppSyncRevision` (
          `IdCondominio` int unsigned NOT NULL,
          `CodigoModulo` varchar(40) NOT NULL,
          `Revision` bigint unsigned NOT NULL DEFAULT 0,
          `DataHoraAtualizacaoUtc` datetime(6) NOT NULL,
          PRIMARY KEY (`IdCondominio`, `CodigoModulo`),
          KEY `idx_CondominioAppSyncRevision_Atualizado` (`DataHoraAtualizacaoUtc`),
          CONSTRAINT `fk_CondominioAppSyncRevision_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        """;

    public static async Task<int> EnsureAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var dbName = await db.Database.SqlQueryRaw<string>("SELECT DATABASE() AS Value").FirstAsync(ct);
        if (!string.Equals(dbName, "condominium", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogError("Database atual é {Db}, esperado condominium.", dbName);
            return 1;
        }

        logger.LogInformation("Garantindo tabela AppBanner (CREATE TABLE IF NOT EXISTS)...");
        await db.Database.ExecuteSqlRawAsync(CreateSql, ct);

        var existe = await db.Database.SqlQueryRaw<int>(
            "SELECT COUNT(*) AS Value FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'AppBanner'")
            .FirstAsync(ct);
        if (existe == 0)
        {
            logger.LogError("Tabela AppBanner não foi criada.");
            return 1;
        }

        if (!await EnsureFkOrigemAsync(db, logger, ct))
            return 1;

        logger.LogInformation("Garantindo tabela CondominioAppSyncRevision...");
        await db.Database.ExecuteSqlRawAsync(CreateSyncRevisionSql, ct);

        logger.LogInformation("Tabela AppBanner alinhada no RDS.");
        return 0;
    }

    private static async Task<bool> EnsureFkOrigemAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        var fkExiste = await db.Database.SqlQueryRaw<int>(
            """
            SELECT COUNT(*) AS Value FROM information_schema.table_constraints
            WHERE table_schema = DATABASE() AND table_name = 'AppBanner'
              AND constraint_name = 'fk_AppBanner_IdBannerOrigem' AND constraint_type = 'FOREIGN KEY'
            """).FirstAsync(ct);
        if (fkExiste > 0)
        {
            logger.LogInformation("FK fk_AppBanner_IdBannerOrigem já presente.");
            return true;
        }

        var invalidos = await db.Database.SqlQueryRaw<int>(ContarOrigemInvalidaSql).FirstAsync(ct);
        if (invalidos > 0)
        {
            logger.LogWarning("AppBanner: {Count} referência(s) IdBannerOrigem inválida(s); higienizando.", invalidos);
            await db.Database.ExecuteSqlRawAsync(HigienizarOrigemSql, ct);
            var restantes = await db.Database.SqlQueryRaw<int>(ContarOrigemInvalidaSql).FirstAsync(ct);
            if (restantes > 0)
            {
                logger.LogError("Referências IdBannerOrigem inválidas persistem após higienização ({Count}).", restantes);
                return false;
            }
        }

        logger.LogInformation("Aplicando FK fk_AppBanner_IdBannerOrigem (RESTRICT/RESTRICT)...");
        await db.Database.ExecuteSqlRawAsync(AddFkOrigemSql, ct);
        logger.LogInformation("FK fk_AppBanner_IdBannerOrigem aplicada.");
        return true;
    }
}