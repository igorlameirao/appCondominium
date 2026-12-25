using System.Data;
using System.Text.RegularExpressions;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

/// <summary>
/// DDL + seed tipos + import SCO dos catálogos globais de veículo.
/// Use: dotnet run --project WebApi/AppCondominium.Tools -- migrate-veiculo-catalogo
/// Insp.: dotnet run --project WebApi/AppCondominium.Tools -- inspect-veiculo-catalogo
/// </summary>
public static class VeiculoCatalogoMigration
{
    public static async Task<int> InspectAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await GarantirConexaoAsync(db, logger, ct))
            return 1;

        foreach (var table in new[] { "VeiculoTipo", "VeiculoFabricante", "VeiculoModelo" })
        {
            if (!await TableExistsAsync(db, table, ct))
            {
                logger.LogWarning("{Table}: não existe.", table);
                continue;
            }

            var cols = await ListColumnsAsync(db, table, ct);
            logger.LogInformation("{Table} ({Count} colunas): {Columns}", table, cols.Count, string.Join(", ", cols));
            var count = await ScalarLongAsync(db, $"SELECT COUNT(*) FROM `{table}`", ct);
            logger.LogInformation("{Table}: {Count} registros.", table, count);
        }

        var fks = await ListForeignKeysAsync(db, "VeiculoModelo", ct);
        if (fks.Count > 0)
            logger.LogInformation("VeiculoModelo FKs: {Fks}", string.Join("; ", fks));

        return 0;
    }

    public static async Task<int> EnsureAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await GarantirConexaoAsync(db, logger, ct))
            return 1;

        await AplicarSqlArquivoAsync(db, logger, EncontrarMigracaoSql(), ct);
        await RemoverColunasObsoletasTipoAsync(db, logger, ct);
        await GarantirIndicesUnicidadeAtivosAsync(db, logger, ct);
        await GarantirTiposScoAsync(db, logger, ct);
        await ImportarScoSeVazioAsync(db, logger, ct);

        logger.LogInformation(
            "Catálogo veículo — tipos: {T}, fabricantes: {F}, modelos: {M}.",
            await ScalarLongAsync(db, "SELECT COUNT(*) FROM VeiculoTipo", ct),
            await ScalarLongAsync(db, "SELECT COUNT(*) FROM VeiculoFabricante", ct),
            await ScalarLongAsync(db, "SELECT COUNT(*) FROM VeiculoModelo", ct));
        return 0;
    }

    internal static async Task<bool> GarantirConexaoAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection().ConnectionString;
        if (string.IsNullOrWhiteSpace(conn) || conn.Contains("Server=;", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogError(
                "ConnectionStrings:DefaultConnection não configurada. Configure user-secrets na API.");
            return false;
        }

        var dbName = await ScalarStringAsync(db, "SELECT DATABASE()", ct);
        logger.LogInformation("Conexão — host: {Host}, database: {Db}", db.Database.GetDbConnection().DataSource, dbName);
        return !string.IsNullOrWhiteSpace(dbName);
    }

    private static async Task AplicarSqlArquivoAsync(AppDbContext db, ILogger logger, string? path, CancellationToken ct)
    {
        if (path == null || !File.Exists(path))
        {
            logger.LogWarning("Arquivo de migração não encontrado; aplicando DDL embutido.");
            await db.Database.ExecuteSqlRawAsync(DdlEmbutido, ct);
            return;
        }

        var sql = await File.ReadAllTextAsync(path, ct);
        foreach (var batch in SplitBatches(sql))
        {
            if (string.IsNullOrWhiteSpace(batch)) continue;
            await db.Database.ExecuteSqlRawAsync(batch, ct);
        }

        logger.LogInformation("DDL aplicado a partir de {Path}.", path);
    }

    private static async Task RemoverColunasObsoletasTipoAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        if (!await TableExistsAsync(db, "VeiculoTipo", ct))
            return;

        foreach (var col in new[] { "CodigoLegado", "OrdemExibicao" })
        {
            if (!await ColumnExistsAsync(db, "VeiculoTipo", col, ct))
                continue;
            logger.LogInformation("Removendo coluna obsoleta VeiculoTipo.{Col}.", col);
            await db.Database.ExecuteSqlRawAsync($"ALTER TABLE `VeiculoTipo` DROP COLUMN `{col}`", ct);
        }

        await DropIndexIfExistsAsync(db, "VeiculoTipo", "uq_VeiculoTipo_CodigoLegado", ct);
    }

    private static async Task GarantirIndicesUnicidadeAtivosAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        if (await TableExistsAsync(db, "VeiculoFabricante", ct)
            && !await ColumnExistsAsync(db, "VeiculoFabricante", "NomeAtivo", ct))
        {
            logger.LogInformation("Criando índice único NomeAtivo em VeiculoFabricante.");
            await db.Database.ExecuteSqlRawAsync(
                """
                ALTER TABLE `VeiculoFabricante`
                  ADD COLUMN `NomeAtivo` VARCHAR(100) GENERATED ALWAYS AS (IF(`Excluido` = 0, `Nome`, NULL)) STORED,
                  ADD UNIQUE KEY `uq_VeiculoFabricante_NomeAtivo` (`NomeAtivo`);
                """,
                ct);
        }

        if (await TableExistsAsync(db, "VeiculoModelo", ct)
            && !await ColumnExistsAsync(db, "VeiculoModelo", "NomeAtivo", ct))
        {
            logger.LogInformation("Criando índice único (fabricante, NomeAtivo) em VeiculoModelo.");
            await db.Database.ExecuteSqlRawAsync(
                """
                ALTER TABLE `VeiculoModelo`
                  ADD COLUMN `NomeAtivo` VARCHAR(100) GENERATED ALWAYS AS (IF(`Excluido` = 0, `Nome`, NULL)) STORED,
                  ADD UNIQUE KEY `uq_VeiculoModelo_Fab_NomeAtivo` (`IdVeiculoFabricante`, `NomeAtivo`);
                """,
                ct);
        }
    }

    private static async Task GarantirTiposScoAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        if (!await TableExistsAsync(db, "VeiculoTipo", ct))
            return;
        if (await ScalarLongAsync(db, "SELECT COUNT(*) FROM VeiculoTipo", ct) > 0)
            return;

        logger.LogInformation("Inserindo seed dos 6 tipos SCO.");
        await db.Database.ExecuteSqlRawAsync(
            """
            INSERT INTO VeiculoTipo (IdVeiculoTipo, Nome, Ativo) VALUES
            (1, 'Moto', 1),
            (2, 'Carro', 1),
            (3, 'Ônibus', 1),
            (4, 'Caminhão', 1),
            (5, 'Quadriciclo', 1),
            (6, 'UTV', 1);
            ALTER TABLE `VeiculoTipo` AUTO_INCREMENT = 7;
            """,
            ct);
    }

    private static async Task ImportarScoSeVazioAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        if (!await TableExistsAsync(db, "VeiculoFabricante", ct))
            return;
        if (await ScalarLongAsync(db, "SELECT COUNT(*) FROM VeiculoFabricante", ct) > 0)
            return;

        var path = EncontrarReferenciaScoSql();
        if (path == null)
        {
            logger.LogWarning("Referência SCO não encontrada (database/scripts/sco_NovaTabelaVeiculosMd001.reference.sql).");
            return;
        }

        var fab = 0;
        var mod = 0;
        var linhas = (await File.ReadAllLinesAsync(path, ct)).Select(NormalizarLinhaValoresSco).Where(l => l.Length > 0).ToList();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        foreach (var line in linhas)
        {
            var mFab = Regex.Match(line, @"^\((\d+),'((?:[^'\\]|\\.)*)'\)$");
            if (!mFab.Success) continue;
            var nome = mFab.Groups[2].Value.Replace("'", "''");
            await db.Database.ExecuteSqlRawAsync(
                $"INSERT INTO VeiculoFabricante (IdVeiculoFabricante, Nome, Excluido) VALUES ({mFab.Groups[1].Value}, '{nome}', 0)",
                ct);
            fab++;
        }

        foreach (var line in linhas)
        {
            var mMod = Regex.Match(line, @"^\((\d+),'((?:[^'\\]|\\.)*)',(\d+),(\d+)\)$");
            if (!mMod.Success) continue;
            var nomeMod = mMod.Groups[2].Value.Replace("'", "''");
            await db.Database.ExecuteSqlRawAsync(
                $"""
                 INSERT INTO VeiculoModelo (IdVeiculoModelo, Nome, IdVeiculoFabricante, IdVeiculoTipo, Excluido)
                 VALUES ({mMod.Groups[1].Value}, '{nomeMod}', {mMod.Groups[3].Value}, {mMod.Groups[4].Value}, 0)
                 """,
                ct);
            mod++;
        }

        await db.Database.ExecuteSqlRawAsync(
            """
            ALTER TABLE `VeiculoFabricante` AUTO_INCREMENT = 69;
            ALTER TABLE `VeiculoModelo` AUTO_INCREMENT = 310;
            """,
            ct);
        await tx.CommitAsync(ct);
        logger.LogInformation("Import SCO: {Fab} fabricantes, {Mod} modelos.", fab, mod);
    }

    private static string NormalizarLinhaValoresSco(string raw)
    {
        var line = raw.Trim();
        if (line.StartsWith("INSERT", StringComparison.OrdinalIgnoreCase)) return string.Empty;
        if (line.StartsWith("--", StringComparison.Ordinal)) return string.Empty;
        if (line.EndsWith(';')) line = line[..^1].TrimEnd();
        if (line.EndsWith(',')) line = line[..^1];
        return line.Trim();
    }

    internal static string? EncontrarMigracaoSql() => EncontrarRepoFile("database", "migrations", "20261218_veiculo_catalogos_globais.sql");

    internal static string? EncontrarReferenciaScoSql() =>
        EncontrarRepoFile("database", "scripts", "sco_NovaTabelaVeiculosMd001.reference.sql");

    internal static string? EncontrarRepoFile(params string[] parts)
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

    internal static IEnumerable<string> SplitSqlBatches(string sql) => SplitBatches(sql);

    private static IEnumerable<string> SplitBatches(string sql)
    {
        var current = new System.Text.StringBuilder();
        foreach (var line in sql.Split('\n'))
        {
            var t = line.Trim();
            if (t.StartsWith("--", StringComparison.Ordinal)) continue;
            current.AppendLine(line);
            if (t.EndsWith(';'))
            {
                yield return current.ToString();
                current.Clear();
            }
        }

        if (current.Length > 0)
            yield return current.ToString();
    }

    private const string DdlEmbutido = """
        CREATE TABLE IF NOT EXISTS `VeiculoTipo` (
          `IdVeiculoTipo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `Nome` VARCHAR(50) NOT NULL,
          `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
          PRIMARY KEY (`IdVeiculoTipo`),
          UNIQUE KEY `uq_VeiculoTipo_Nome` (`Nome`),
          KEY `idx_VeiculoTipo_Ativo` (`Ativo`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        """;

    private static async Task<bool> TableExistsAsync(AppDbContext db, string table, CancellationToken ct)
    {
        var n = await ScalarLongAsync(db,
            "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = {0}",
            ct,
            table);
        return n > 0;
    }

    private static async Task<bool> ColumnExistsAsync(AppDbContext db, string table, string column, CancellationToken ct)
    {
        var n = await ScalarLongAsync(db,
            """
            SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = {0} AND COLUMN_NAME = {1}
            """,
            ct,
            table,
            column);
        return n > 0;
    }

    private static async Task DropIndexIfExistsAsync(AppDbContext db, string table, string index, CancellationToken ct)
    {
        var n = await ScalarLongAsync(db,
            """
            SELECT COUNT(*) FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = {0} AND INDEX_NAME = {1}
            """,
            ct,
            table,
            index);
        if (n == 0) return;
        await db.Database.ExecuteSqlRawAsync($"ALTER TABLE `{table}` DROP INDEX `{index}`", ct);
    }

    private static async Task<List<string>> ListColumnsAsync(AppDbContext db, string table, CancellationToken ct)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText =
            """
            SELECT COLUMN_NAME FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t
            ORDER BY ORDINAL_POSITION
            """;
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

    private static async Task<List<string>> ListForeignKeysAsync(AppDbContext db, string table, CancellationToken ct)
    {
        await using var cmd = db.Database.GetDbConnection().CreateCommand();
        if (cmd.Connection?.State != ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
        cmd.CommandText =
            """
            SELECT CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
            FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND REFERENCED_TABLE_NAME IS NOT NULL
            """;
        var p = cmd.CreateParameter();
        p.ParameterName = "@t";
        p.Value = table;
        cmd.Parameters.Add(p);
        var list = new List<string>();
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            list.Add($"{r.GetString(0)}: {r.GetString(1)} -> {r.GetString(2)}.{r.GetString(3)}");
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
}