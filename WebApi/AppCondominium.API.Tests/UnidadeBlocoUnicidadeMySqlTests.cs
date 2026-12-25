using MySqlConnector;
using Xunit;
using Xunit.Abstractions;

namespace AppCondominium.API.Tests;

/// <summary>Evidência em MySQL real: índices funcionais e rejeição de duplicatas de unidade e bloco.</summary>
[Trait("Category", "MySqlIntegration")]
public class UnidadeBlocoUnicidadeMySqlTests(ITestOutputHelper output)
{
    private const string VariavelConexao = "APP_TEST_MYSQL_CONNECTION";

    [SkippableFact]
    public async Task MySql_rejeita_duplicatas_de_unidade_e_bloco_e_permite_condominio_misto()
    {
        var cs = Environment.GetEnvironmentVariable(VariavelConexao);
        Skip.If(string.IsNullOrWhiteSpace(cs), $"Tier B omitido: defina {VariavelConexao} para integração MySQL.");

        await using var conn = new MySqlConnection(cs);
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(12));
            await conn.OpenAsync(cts.Token);
        }
        catch (Exception ex)
        {
            Skip.If(true, $"Tier B omitido: conexão MySQL indisponível ({ex.Message}).");
            throw;
        }

        await AssertSchemaAsync(conn);

        var (idCondominio, idBloco, idTipo) = await SeedRefsAsync(conn);
        output.WriteLine($"Seed condo={idCondominio} bloco={idBloco} tipo={idTipo}");

        const uint numeroComBloco = 999991;
        const uint numeroSemBloco = 999992;
        const uint numeroMisto = 999993;
        const string blocoSmoke = "ZZZ-SMOKE-TIERB";

        await CleanupAsync(conn, idCondominio, numeroComBloco, numeroSemBloco, numeroMisto);

        try
        {
            await ExecAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, @b, @n, @t)",
                ("@c", idCondominio), ("@b", idBloco), ("@n", numeroComBloco), ("@t", idTipo));
            var dupBloco = await AssertDuplicateAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, @b, @n, @t)",
                ("@c", idCondominio), ("@b", idBloco), ("@n", numeroComBloco), ("@t", idTipo));
            output.WriteLine(dupBloco);

            await ExecAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, NULL, @n, @t)",
                ("@c", idCondominio), ("@n", numeroSemBloco), ("@t", idTipo));
            var dupSemBloco = await AssertDuplicateAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, NULL, @n, @t)",
                ("@c", idCondominio), ("@n", numeroSemBloco), ("@t", idTipo));
            output.WriteLine(dupSemBloco);

            await ExecAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, @b, @n, @t)",
                ("@c", idCondominio), ("@b", idBloco), ("@n", numeroMisto), ("@t", idTipo));
            await ExecAsync(conn,
                "INSERT INTO Unidade (IdCondominio, IdBloco, Numero, IdTipoUnidade) VALUES (@c, NULL, @n, @t)",
                ("@c", idCondominio), ("@n", numeroMisto), ("@t", idTipo));
            output.WriteLine("OK unidade mista: mesmo numero com e sem bloco permitido.");

            await ExecAsync(conn,
                "INSERT INTO Bloco (IdCondominio, Descricao) VALUES (@c, @d)",
                ("@c", idCondominio), ("@d", blocoSmoke));
            var dupDesc = await AssertDuplicateAsync(conn,
                "INSERT INTO Bloco (IdCondominio, Descricao) VALUES (@c, @d)",
                ("@c", idCondominio), ("@d", blocoSmoke));
            output.WriteLine(dupDesc);

            var dupCase = await AssertDuplicateAsync(conn,
                "INSERT INTO Bloco (IdCondominio, Descricao) VALUES (@c, @d)",
                ("@c", idCondominio), ("@d", "  zzz-smoke-tierb  "));
            output.WriteLine(dupCase);
        }
        finally
        {
            await CleanupAsync(conn, idCondominio, numeroComBloco, numeroSemBloco, numeroMisto);
        }
    }

    private async Task AssertSchemaAsync(MySqlConnection conn)
    {
        await using (var cmd = new MySqlCommand("""
            SELECT COLUMN_NAME, IS_NULLABLE
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND COLUMN_NAME IN ('IdBloco', 'Numero')
            """, conn))
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            var cols = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            while (await reader.ReadAsync())
                cols[reader.GetString(0)] = reader.GetString(1);
            Assert.Equal("YES", cols["IdBloco"]);
            Assert.Equal("NO", cols["Numero"]);
            output.WriteLine($"Schema Unidade: IdBloco NULL={cols["IdBloco"]}; Numero NULL={cols["Numero"]}");
        }

        await AssertIndexAsync(conn, "Unidade", "uq_Unidade_Condo_BlocoNumero");
        await AssertIndexAsync(conn, "Bloco", "uq_Bloco_Condo_DescricaoNorm");
    }

    private async Task AssertIndexAsync(MySqlConnection conn, string table, string index)
    {
        await using var cmd = new MySqlCommand("""
            SELECT NON_UNIQUE, COLUMN_NAME, EXPRESSION
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i
            ORDER BY SEQ_IN_INDEX
            """, conn);
        cmd.Parameters.AddWithValue("@t", table);
        cmd.Parameters.AddWithValue("@i", index);
        await using var reader = await cmd.ExecuteReaderAsync();
        var linhas = 0;
        while (await reader.ReadAsync())
        {
            linhas++;
            Assert.Equal(0, Convert.ToInt32(reader.GetValue(0)));
            output.WriteLine($"Indice {index}: col={reader.GetValue(1)} expr={reader.GetValue(2)}");
        }
        Assert.True(linhas > 0, $"Índice {index} ausente em {table}.");
    }

    private static async Task<(uint Condo, uint Bloco, uint Tipo)> SeedRefsAsync(MySqlConnection conn)
    {
        await using var cmd = new MySqlCommand("""
            SELECT u.IdCondominio, u.IdBloco, u.IdTipoUnidade
            FROM Unidade u
            WHERE u.IdBloco IS NOT NULL
            LIMIT 1
            """, conn);
        await using var reader = await cmd.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync(), "Não há unidade com bloco para o smoke MySQL.");
        return (reader.GetUInt32(0), reader.GetUInt32(1), reader.GetUInt32(2));
    }

    private static async Task ExecAsync(MySqlConnection conn, string sql, params (string Name, object Value)[] args)
    {
        await using var cmd = new MySqlCommand(sql, conn);
        foreach (var (name, value) in args)
            cmd.Parameters.AddWithValue(name, value);
        await cmd.ExecuteNonQueryAsync();
    }

    private static async Task<string> AssertDuplicateAsync(MySqlConnection conn, string sql, params (string Name, object Value)[] args)
    {
        var ex = await Assert.ThrowsAsync<MySqlException>(() => ExecAsync(conn, sql, args));
        Assert.Equal(1062, ex.Number);
        return $"OK MySQL rejeitou duplicata (1062): {ex.Message}";
    }

    private static async Task CleanupAsync(MySqlConnection conn, uint condo, uint n1, uint n2, uint n3)
    {
        await ExecAsync(conn,
            "DELETE FROM Unidade WHERE IdCondominio = @c AND Numero IN (@n1, @n2, @n3)",
            ("@c", condo), ("@n1", n1), ("@n2", n2), ("@n3", n3));
        await ExecAsync(conn,
            "DELETE FROM Bloco WHERE IdCondominio = @c AND LOWER(TRIM(Descricao)) = 'zzz-smoke-tierb'",
            ("@c", condo));
    }
}
