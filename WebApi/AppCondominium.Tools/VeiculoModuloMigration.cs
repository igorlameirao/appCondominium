using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

/// <summary>
/// DDL módulo veículos/vagas. Use: migrate-veiculos-modulo | inspect-veiculos-modulo
/// </summary>
public static class VeiculoModuloMigration
{
    private const string MigrationFile = "20261221_veiculos_vagas_modulo.sql";
    private const string AutoIncrementMigrationFile = "20261222_veiculos_mov_id_autoincrement.sql";

    public static async Task<int> InspectAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await VeiculoCatalogoMigration.GarantirConexaoAsync(db, logger, ct))
            return 1;

        foreach (var table in new[]
                 {
                     "Veiculo", "Vaga", "VeiculoMovimentacao", "VeiculoMovimentacaoHistorico"
                 })
        {
            if (!await TableExistsAsync(db, table, ct))
            {
                logger.LogWarning("{Table}: não existe.", table);
                continue;
            }

            var count = await ScalarLongAsync(db, $"SELECT COUNT(*) FROM `{table}`", ct);
            logger.LogInformation("{Table}: {Count} registros.", table, count);
        }

        foreach (var col in new[] { ("Condominio", "QuantidadeVagas"), ("Condominio", "ModoControleLimiteVagas"), ("Unidade", "QuantidadeVagas") })
        {
            var ok = await ColumnExistsAsync(db, col.Item1, col.Item2, ct);
            logger.LogInformation("{Table}.{Col}: {Status}.", col.Item1, col.Item2, ok ? "ok" : "ausente");
        }

        var autoInc = await ColumnIsAutoIncrementAsync(db, "VeiculoMovimentacao", "IdVeiculoMovimentacao", ct);
        logger.LogInformation("VeiculoMovimentacao.IdVeiculoMovimentacao AUTO_INCREMENT: {Status}.", autoInc ? "ok" : "ausente (aplique 20261222_veiculos_mov_id_autoincrement.sql)");

        return 0;
    }

    public static async Task<int> EnsureAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await VeiculoCatalogoMigration.GarantirConexaoAsync(db, logger, ct))
            return 1;

        var path = VeiculoCatalogoMigration.EncontrarRepoFile("database", "migrations", MigrationFile);
        if (path == null || !File.Exists(path))
        {
            logger.LogError("Arquivo {File} não encontrado.", MigrationFile);
            return 1;
        }

        var sql = await File.ReadAllTextAsync(path, ct);
        foreach (var batch in VeiculoCatalogoMigration.SplitSqlBatches(sql))
        {
            if (string.IsNullOrWhiteSpace(batch)) continue;
            await db.Database.ExecuteSqlRawAsync(batch, ct);
        }

        logger.LogInformation("Módulo veículos/vagas aplicado ({Path}).", path);
        return 0;
    }

    public static async Task<int> EnsureAutoIncrementAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await VeiculoCatalogoMigration.GarantirConexaoAsync(db, logger, ct))
            return 1;

        var path = VeiculoCatalogoMigration.EncontrarRepoFile("database", "migrations", AutoIncrementMigrationFile);
        if (path == null || !File.Exists(path))
        {
            logger.LogError("Arquivo {File} não encontrado.", AutoIncrementMigrationFile);
            return 1;
        }

        var sql = await File.ReadAllTextAsync(path, ct);
        foreach (var batch in VeiculoCatalogoMigration.SplitSqlBatches(sql))
        {
            if (string.IsNullOrWhiteSpace(batch)) continue;
            await db.Database.ExecuteSqlRawAsync(batch, ct);
        }

        logger.LogInformation("AUTO_INCREMENT VeiculoMovimentacao aplicado ({Path}).", path);
        return 0;
    }

    private static async Task<bool> TableExistsAsync(AppDbContext db, string table, CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var cmd = db.Database.GetDbConnection().CreateCommand();
            cmd.CommandText =
                "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t";
            var p = cmd.CreateParameter();
            p.ParameterName = "@t";
            p.Value = table;
            cmd.Parameters.Add(p);
            var r = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt64(r) > 0;
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    private static async Task<bool> ColumnExistsAsync(AppDbContext db, string table, string column, CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var cmd = db.Database.GetDbConnection().CreateCommand();
            cmd.CommandText =
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c";
            var pt = cmd.CreateParameter();
            pt.ParameterName = "@t";
            pt.Value = table;
            cmd.Parameters.Add(pt);
            var pc = cmd.CreateParameter();
            pc.ParameterName = "@c";
            pc.Value = column;
            cmd.Parameters.Add(pc);
            var r = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt64(r) > 0;
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    private static async Task<bool> ColumnIsAutoIncrementAsync(AppDbContext db, string table, string column, CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var cmd = db.Database.GetDbConnection().CreateCommand();
            cmd.CommandText =
                "SELECT EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c";
            var pt = cmd.CreateParameter();
            pt.ParameterName = "@t";
            pt.Value = table;
            cmd.Parameters.Add(pt);
            var pc = cmd.CreateParameter();
            pc.ParameterName = "@c";
            pc.Value = column;
            cmd.Parameters.Add(pc);
            var r = await cmd.ExecuteScalarAsync(ct);
            return r is string extra && extra.Contains("auto_increment", StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    private static async Task<long> ScalarLongAsync(AppDbContext db, string sql, CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var cmd = db.Database.GetDbConnection().CreateCommand();
            cmd.CommandText = sql;
            var r = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt64(r);
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}