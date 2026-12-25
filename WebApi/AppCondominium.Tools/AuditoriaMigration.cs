using System.Data;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

public static class AuditoriaMigration
{
    public static async Task<int> InspectAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await GarantirConexaoAsync(db, logger, ct))
            return 1;

        if (!await TableExistsAsync(db, "AuditoriaLog", ct))
        {
            logger.LogWarning("AuditoriaLog: não existe.");
            return 0;
        }

        var cols = await ListColumnsAsync(db, "AuditoriaLog", ct);
        logger.LogInformation("AuditoriaLog ({Count} colunas): {Columns}", cols.Count, string.Join(", ", cols));
        var indexes = await ListIndexesAsync(db, "AuditoriaLog", ct);
        logger.LogInformation("Índices: {Indexes}", string.Join("; ", indexes));
        var fks = await ListForeignKeysAsync(db, "AuditoriaLog", ct);
        logger.LogInformation("FKs: {Count}", fks.Count);
        var triggers = await ListTriggersAsync(db, ct);
        logger.LogInformation("Triggers: {Triggers}", string.Join(", ", triggers));
        logger.LogInformation("Registros: {Count}", await ScalarLongAsync(db, "SELECT COUNT(*) FROM AuditoriaLog", ct));
        logger.LogInformation("Usuario: {User}", await ScalarStringAsync(db, "SELECT CURRENT_USER()", ct));
        logger.LogInformation("log_bin_trust_function_creators: {Flag}", await ScalarStringAsync(db, "SELECT @@log_bin_trust_function_creators", ct));
        return 0;
    }

    public static async Task<int> EnsureAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await GarantirConexaoAsync(db, logger, ct))
            return 1;

        var path = EncontrarRepoFile("database", "migrations", "20261221_auditoria_log.sql");
        if (path != null && File.Exists(path))
        {
            var sql = string.Join('\n', (await File.ReadAllLinesAsync(path, ct))
                .Where(l => !l.TrimStart().StartsWith("--", StringComparison.Ordinal)));
            await db.Database.ExecuteSqlRawAsync(sql, ct);
            logger.LogInformation("DDL aplicado a partir de {Path}.", path);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync(DdlEmbutido, ct);
        }

        await GarantirTriggerAsync(db, "trg_AuditoriaLog_bu", """
            CREATE TRIGGER trg_AuditoriaLog_bu
            BEFORE UPDATE ON AuditoriaLog
            FOR EACH ROW
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'AuditoriaLog é imutável'
            """, logger, ct);

        await GarantirTriggerAsync(db, "trg_AuditoriaLog_bd", """
            CREATE TRIGGER trg_AuditoriaLog_bd
            BEFORE DELETE ON AuditoriaLog
            FOR EACH ROW
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'AuditoriaLog é imutável'
            """, logger, ct);

        logger.LogInformation("AuditoriaLog pronta.");
        return 0;
    }

    private static async Task GarantirTriggerAsync(AppDbContext db, string nome, string ddl, ILogger logger, CancellationToken ct)
    {
        var n = await ScalarLongAsync(db,
            "SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND TRIGGER_NAME = {0}",
            ct, nome);
        if (n > 0)
            return;
        try
        {
            await db.Database.ExecuteSqlRawAsync(ddl, ct);
        }
        catch (Exception ex) when (ex.Message.Contains("SUPER", StringComparison.OrdinalIgnoreCase)
                                   || ex.Message.Contains("log_bin_trust_function_creators", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogWarning("CREATE TRIGGER exigiu log_bin_trust_function_creators. Tentando habilitar na sessão/global.");
            try
            {
                await db.Database.ExecuteSqlRawAsync("SET GLOBAL log_bin_trust_function_creators = 1", ct);
            }
            catch (Exception setEx)
            {
                logger.LogError(setEx, "Sem privilégio para criar trigger nem para habilitar log_bin_trust_function_creators.");
                throw;
            }
            await db.Database.ExecuteSqlRawAsync(ddl, ct);
        }
        logger.LogInformation("Trigger {Nome} criado.", nome);
    }

    private static async Task<bool> GarantirConexaoAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection().ConnectionString;
        if (string.IsNullOrWhiteSpace(conn) || conn.Contains("Server=;", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogError("ConnectionStrings:DefaultConnection não configurada.");
            return false;
        }
        var dbName = await ScalarStringAsync(db, "SELECT DATABASE()", ct);
        logger.LogInformation("Conexão — host: {Host}, database: {Db}", db.Database.GetDbConnection().DataSource, dbName);
        return !string.IsNullOrWhiteSpace(dbName);
    }

    private static string? EncontrarRepoFile(params string[] parts)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null)
        {
            var candidate = Path.Combine(new[] { dir.FullName }.Concat(parts).ToArray());
            if (File.Exists(candidate))
                return candidate;
            dir = dir.Parent;
        }
        return null;
    }

    private const string DdlEmbutido = """
        CREATE TABLE IF NOT EXISTS `AuditoriaLog` (
          `IdAuditoria` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          `IdCondominio` INT UNSIGNED NULL,
          `Entidade` VARCHAR(64) NOT NULL,
          `EntidadeId` VARCHAR(64) NOT NULL,
          `TipoOperacao` TINYINT UNSIGNED NOT NULL,
          `Acao` VARCHAR(40) NOT NULL,
          `IdPessoaAtor` INT UNSIGNED NULL,
          `IdVinculoAtor` INT UNSIGNED NULL,
          `IdPerfilAtor` INT UNSIGNED NULL,
          `DataHora` DATETIME(3) NOT NULL,
          `Origem` TINYINT UNSIGNED NOT NULL,
          `Ip` VARCHAR(45) NULL,
          `Dados` JSON NULL,
          PRIMARY KEY (`IdAuditoria`),
          KEY `idx_AuditoriaLog_Condo_Data` (`IdCondominio`, `DataHora`, `IdAuditoria`),
          KEY `idx_AuditoriaLog_Condo_Entidade` (`IdCondominio`, `Entidade`, `EntidadeId`, `DataHora`),
          KEY `idx_AuditoriaLog_Condo_Pessoa` (`IdCondominio`, `IdPessoaAtor`, `DataHora`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        """;

    private static async Task<bool> TableExistsAsync(AppDbContext db, string table, CancellationToken ct)
        => await ScalarLongAsync(db,
            "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = {0}",
            ct, table) > 0;

    private static async Task<List<string>> ListColumnsAsync(AppDbContext db, string table, CancellationToken ct)
        => await ListStringsAsync(db,
            "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t ORDER BY ORDINAL_POSITION",
            table, ct);

    private static async Task<List<string>> ListIndexesAsync(AppDbContext db, string table, CancellationToken ct)
        => await ListStringsAsync(db,
            "SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t",
            table, ct);

    private static async Task<List<string>> ListForeignKeysAsync(AppDbContext db, string table, CancellationToken ct)
        => await ListStringsAsync(db,
            "SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND REFERENCED_TABLE_NAME IS NOT NULL",
            table, ct);

    private static async Task<List<string>> ListTriggersAsync(AppDbContext db, CancellationToken ct)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText = "SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'AuditoriaLog'";
        var list = new List<string>();
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            list.Add(r.GetString(0));
        return list;
    }

    private static async Task<List<string>> ListStringsAsync(AppDbContext db, string sql, string table, CancellationToken ct)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText = sql;
        var p = cmd.CreateParameter();
        p.ParameterName = "@t";
        p.Value = table;
        cmd.Parameters.Add(p);
        var list = new List<string>();
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            list.Add(r.GetString(0));
        return list;
    }

    private static async Task<long> ScalarLongAsync(AppDbContext db, string sql, CancellationToken ct, params object[] parameters)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText = sql;
        for (var i = 0; i < parameters.Length; i++)
        {
            var p = cmd.CreateParameter();
            p.ParameterName = $"@p{i}";
            p.Value = parameters[i];
            cmd.Parameters.Add(p);
            cmd.CommandText = cmd.CommandText.Replace($"{{{i}}}", $"@p{i}");
        }
        var o = await cmd.ExecuteScalarAsync(ct);
        return o == null || o is DBNull ? 0 : Convert.ToInt64(o);
    }

    private static async Task<string?> ScalarStringAsync(AppDbContext db, string sql, CancellationToken ct)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText = sql;
        var o = await cmd.ExecuteScalarAsync(ct);
        return o == null || o is DBNull ? null : Convert.ToString(o);
    }

    public static async Task<int> RemoverPermissionKeyAuditoriaPlataformaAsync(
        IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        const string chave = "AUDITORIALOGPLATAFORMA";
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await GarantirConexaoAsync(db, logger, ct))
            return 1;

        var captura = scope.ServiceProvider.GetService<AppCondominium.Application.Interfaces.IAuditoriaCaptura>();
        if (captura != null)
            captura.SuprimirCaptura = true;

        var key = await db.PermissionKey.IgnoreQueryFilters().FirstOrDefaultAsync(k => k.Chave == chave, ct);
        if (key == null)
        {
            logger.LogInformation("PermissionKey {Chave} já ausente.", chave);
            return 0;
        }

        var idKey = key.IdPermissionKey;
        var excecoes = await db.PessoaPermissaoExcecao.IgnoreQueryFilters()
            .Where(p => p.IdPermissionKey == idKey).ToListAsync(ct);
        var matriz = await db.PerfilPermissao.IgnoreQueryFilters()
            .Where(p => p.IdPermissionKey == idKey).ToListAsync(ct);
        db.PessoaPermissaoExcecao.RemoveRange(excecoes);
        db.PerfilPermissao.RemoveRange(matriz);
        db.PermissionKey.Remove(key);
        await db.SaveChangesAsync(ct);
        logger.LogInformation(
            "Removidos PermissionKey {Chave}: {Matriz} linhas PerfilPermissao, {Excecao} exceções.",
            chave, matriz.Count, excecoes.Count);
        return 0;
    }
}
