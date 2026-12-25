using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

/// <summary>Diagnóstico somente leitura de unicidade Unidade/Bloco. Use: diagnose-unidade-bloco-unicidade</summary>
public static class UnidadeBlocoUnicidadeDiagnose
{
    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await VeiculoCatalogoMigration.GarantirConexaoAsync(db, logger, ct))
            return 1;

        var version = await ScalarStringAsync(db, "SELECT VERSION()", ct);
        logger.LogInformation("MySQL VERSION: {Version}", version);

        var inconsistencias = 0;

        inconsistencias += await DumpAsync(db, logger, "Unidade.Numero NULL",
            """
            SELECT IdUnidade, IdCondominio, IdBloco, Numero, IdTipoUnidade
            FROM Unidade WHERE Numero IS NULL
            ORDER BY IdCondominio, IdUnidade
            """, ct);

        inconsistencias += await DumpAsync(db, logger, "Duplicata Unidade COM bloco",
            """
            SELECT IdCondominio, IdBloco, Numero, COUNT(*) AS Qtd,
                   GROUP_CONCAT(IdUnidade ORDER BY IdUnidade) AS IdsUnidade
            FROM Unidade
            WHERE IdBloco IS NOT NULL AND Numero IS NOT NULL
            GROUP BY IdCondominio, IdBloco, Numero
            HAVING COUNT(*) > 1
            """, ct);

        inconsistencias += await DumpAsync(db, logger, "Duplicata Unidade SEM bloco",
            """
            SELECT IdCondominio, Numero, COUNT(*) AS Qtd,
                   GROUP_CONCAT(IdUnidade ORDER BY IdUnidade) AS IdsUnidade
            FROM Unidade
            WHERE IdBloco IS NULL AND Numero IS NOT NULL
            GROUP BY IdCondominio, Numero
            HAVING COUNT(*) > 1
            """, ct);

        inconsistencias += await DumpAsync(db, logger, "Unidade IdBloco inválido",
            """
            SELECT u.IdUnidade, u.IdCondominio, u.IdBloco, u.Numero, b.IdCondominio AS BlocoIdCondominio
            FROM Unidade u
            LEFT JOIN Bloco b ON b.IdBloco = u.IdBloco
            WHERE u.IdBloco IS NOT NULL
              AND (b.IdBloco IS NULL OR b.IdCondominio <> u.IdCondominio)
            ORDER BY u.IdCondominio, u.IdUnidade
            """, ct);

        inconsistencias += await DumpAsync(db, logger, "IdBloco = 0",
            "SELECT IdBloco, IdCondominio, Descricao FROM Bloco WHERE IdBloco = 0", ct);
        inconsistencias += await DumpAsync(db, logger, "Unidade IdBloco = 0",
            "SELECT IdUnidade, IdCondominio, IdBloco, Numero FROM Unidade WHERE IdBloco = 0", ct);

        inconsistencias += await DumpAsync(db, logger, "Bloco.Descricao duplicada (TRIM + case)",
            """
            SELECT IdCondominio,
                   LOWER(TRIM(Descricao)) AS DescricaoNormalizada,
                   COUNT(*) AS Qtd,
                   GROUP_CONCAT(IdBloco ORDER BY IdBloco) AS IdsBloco,
                   GROUP_CONCAT(Descricao ORDER BY IdBloco SEPARATOR ' | ') AS DescricoesOriginais
            FROM Bloco
            GROUP BY IdCondominio, LOWER(TRIM(Descricao))
            HAVING COUNT(*) > 1
            """, ct);

        inconsistencias += await DumpAsync(db, logger, "Bloco.Descricao vazia após TRIM",
            "SELECT IdBloco, IdCondominio, Descricao FROM Bloco WHERE TRIM(Descricao) = ''", ct);

        var totalUnidades = await ScalarLongAsync(db, "SELECT COUNT(*) FROM Unidade", ct);
        var numeroNull = await ScalarLongAsync(db, "SELECT COUNT(*) FROM Unidade WHERE Numero IS NULL", ct);
        var semBloco = await ScalarLongAsync(db, "SELECT COUNT(*) FROM Unidade WHERE IdBloco IS NULL", ct);
        var totalBlocos = await ScalarLongAsync(db, "SELECT COUNT(*) FROM Bloco", ct);
        logger.LogInformation(
            "Contagens: unidades={Unidades}, numeroNull={NumeroNull}, semBloco={SemBloco}, blocos={Blocos}",
            totalUnidades, numeroNull, semBloco, totalBlocos);

        if (inconsistencias == 0)
        {
            logger.LogInformation("Diagnóstico limpo: nenhuma inconsistência cadastral bloqueante.");
            return 0;
        }

        logger.LogWarning("Diagnóstico encontrou {N} grupo(s) de inconsistência. Não corrigir automaticamente.", inconsistencias);
        return 2;
    }

    private static async Task<int> DumpAsync(
        AppDbContext db, ILogger logger, string titulo, string sql, CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var rows = 0;
        while (await reader.ReadAsync(ct))
        {
            rows++;
            var parts = new List<string>(reader.FieldCount);
            for (var i = 0; i < reader.FieldCount; i++)
                parts.Add($"{reader.GetName(i)}={reader.GetValue(i)}");
            logger.LogWarning("{Titulo}: {Linha}", titulo, string.Join("; ", parts));
        }

        if (rows == 0)
            logger.LogInformation("{Titulo}: nenhum registro.", titulo);
        return rows > 0 ? 1 : 0;
    }

    private static async Task<long> ScalarLongAsync(AppDbContext db, string sql, CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        var value = await cmd.ExecuteScalarAsync(ct);
        return Convert.ToInt64(value);
    }

    private static async Task<string> ScalarStringAsync(AppDbContext db, string sql, CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        var value = await cmd.ExecuteScalarAsync(ct);
        return Convert.ToString(value) ?? "";
    }
}
