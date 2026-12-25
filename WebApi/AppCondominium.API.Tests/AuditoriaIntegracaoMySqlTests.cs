using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using Xunit;

namespace AppCondominium.API.Tests;

[Trait("Category", "MySqlIntegration")]
[Collection("AuditoriaSerial")]
public class AuditoriaIntegracaoMySqlTests
{
    private const string VariavelConexao = "APP_TEST_MYSQL_CONNECTION";

    [SkippableFact]
    public async Task Mysql_schema_indices_triggers_e_json()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);

        Assert.Equal(13, await ScalarAsync(conn, """
            SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AuditoriaLog'
            """));
        Assert.Equal(0, await ScalarAsync(conn, """
            SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AuditoriaLog' AND REFERENCED_TABLE_NAME IS NOT NULL
            """));
        Assert.True(await ScalarAsync(conn, """
            SELECT COUNT(*) FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AuditoriaLog' AND INDEX_NAME = 'idx_AuditoriaLog_Condo_Data'
            """) > 0);
        var triggers = await ScalarAsync(conn, """
            SELECT COUNT(*) FROM information_schema.TRIGGERS
            WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'AuditoriaLog'
            """);
        Assert.True(triggers >= 2, "Triggers de imutabilidade ausentes. No RDS, habilite log_bin_trust_function_creators e reaplique migrate-auditoria.");
    }

    [SkippableFact]
    public async Task Mysql_rollback_se_log_falhar_desfaz_negocio()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);
        AuditoriaTestHooks.Reset();
        AuditoriaTestHooks.AntesDeGravarLog = () => throw new InvalidOperationException("falha simulada no log");
        try
        {
            await using var db = CriarDb(Environment.GetEnvironmentVariable(VariavelConexao)!, 1);
            var nome = "AudRoll-" + Guid.NewGuid().ToString("N")[..8];
            db.VeiculoTipo.Add(new VeiculoTipo { Nome = nome, Ativo = true });
            var falha = await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
            Assert.Contains("falha simulada no log", falha.Message);

            await using var check = new MySqlCommand("SELECT COUNT(*) FROM VeiculoTipo WHERE Nome = @n", conn);
            check.Parameters.AddWithValue("@n", nome);
            Assert.Equal(0, Convert.ToInt32(await check.ExecuteScalarAsync()));
        }
        finally
        {
            AuditoriaTestHooks.Reset();
        }
    }

    [SkippableFact]
    public async Task Mysql_retry_apos_falha_no_commit_nao_duplica()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);
        AuditoriaTestHooks.Reset();
        AuditoriaTestHooks.FalhasCommitRestantes = 1;
        try
        {
        await using var db = CriarDb(Environment.GetEnvironmentVariable(VariavelConexao)!, 1);
        var nome = "AudRetry-" + Guid.NewGuid().ToString("N")[..8];
        db.VeiculoTipo.Add(new VeiculoTipo { Nome = nome, Ativo = true });
        await db.SaveChangesAsync();

        await using var cmd = new MySqlCommand("SELECT COUNT(*) FROM VeiculoTipo WHERE Nome = @n", conn);
        cmd.Parameters.AddWithValue("@n", nome);
        Assert.Equal(1, Convert.ToInt32(await cmd.ExecuteScalarAsync()));

        await using var cmdLog = new MySqlCommand("SELECT COUNT(*) FROM AuditoriaLog WHERE Entidade = 'VeiculoTipo' AND Dados LIKE @n", conn);
        cmdLog.Parameters.AddWithValue("@n", "%" + nome + "%");
        Assert.Equal(1, Convert.ToInt32(await cmdLog.ExecuteScalarAsync()));
        }
        finally
        {
            AuditoriaTestHooks.Reset();
        }
    }

    [SkippableFact]
    public async Task Mysql_update_delete_direto_sao_bloqueados()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);
        await using var db = CriarDb(Environment.GetEnvironmentVariable(VariavelConexao)!, 1);
        var nome = "AudImut-" + Guid.NewGuid().ToString("N")[..8];
        db.VeiculoTipo.Add(new VeiculoTipo { Nome = nome, Ativo = true });
        await db.SaveChangesAsync();

        var id = await ScalarAsync(conn, "SELECT MAX(IdAuditoria) FROM AuditoriaLog");
        var update = await Assert.ThrowsAsync<MySqlException>(async () =>
        {
            await using var cmd = new MySqlCommand("UPDATE AuditoriaLog SET Acao = 'HACK' WHERE IdAuditoria = @id", conn);
            cmd.Parameters.AddWithValue("@id", id);
            await cmd.ExecuteNonQueryAsync();
        });
        Assert.Contains("imutável", update.Message, StringComparison.OrdinalIgnoreCase);

        await Assert.ThrowsAsync<MySqlException>(async () =>
        {
            await using var cmd = new MySqlCommand("DELETE FROM AuditoriaLog WHERE IdAuditoria = @id", conn);
            cmd.Parameters.AddWithValue("@id", id);
            await cmd.ExecuteNonQueryAsync();
        });
    }

    [SkippableFact]
    public async Task Mysql_concorrencia_duas_inclusoes_nao_duplicam_o_mesmo_fato()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);
        var nome = "AudConc-" + Guid.NewGuid().ToString("N")[..8];

        async Task Tentar()
        {
            await using var db = CriarDb(Environment.GetEnvironmentVariable(VariavelConexao)!, 1);
            db.VeiculoTipo.Add(new VeiculoTipo { Nome = nome, Ativo = true });
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { /* unique do cadastro vencedor */ }
        }

        await Task.WhenAll(Tentar(), Tentar());
        Assert.Equal(1, await ScalarAsync(conn, $"SELECT COUNT(*) FROM VeiculoTipo WHERE Nome = '{nome}'"));
        Assert.Equal(1, await ScalarAsync(conn, $"SELECT COUNT(*) FROM AuditoriaLog WHERE Entidade = 'VeiculoTipo' AND Dados LIKE '%{nome}%'"));
    }

    [SkippableFact]
    public async Task Mysql_pessoa_e_vinculo_mesma_transacao()
    {
        await using var conn = await AbrirAsync();
        await GarantirSchemaAsync(conn);
        await using var db = CriarDb(Environment.GetEnvironmentVariable(VariavelConexao)!, 1);
        var doc = "9" + Random.Shared.Next(100000000, 999999999);
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            var pessoa = new Pessoa { Nome = "Audit Pessoa", CPFCNPJ = doc };
            db.Pessoa.Add(pessoa);
            await db.SaveChangesAsync();
            Assert.True(pessoa.IdPessoa is > 0);
            db.PessoaVinculo.Add(new PessoaVinculo
            {
                IdPessoa = pessoa.IdPessoa,
                IdCondominio = 1,
                CodigoPapelVinculo = 1,
                DataInicio = new DateOnly(2024, 1, 1),
                Responsavel = 0
            });
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        });

        Assert.True(await ScalarAsync(conn, $"SELECT COUNT(*) FROM AuditoriaLog WHERE Entidade = 'Pessoa' AND Dados LIKE '%Audit Pessoa%'") >= 1);
        Assert.True(await ScalarAsync(conn, "SELECT COUNT(*) FROM AuditoriaLog WHERE Entidade = 'PessoaVinculo'") >= 1);
    }

    private static AppDbContext CriarDb(string cs, uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(cs, ServerVersion.Parse("8.4.11-mysql"), mySql =>
            {
                mySql.EnableRetryOnFailure(5, TimeSpan.FromSeconds(10), Array.Empty<int>());
            })
            .Options;
        return new AppDbContext(options, new TenantAud(tenant), new AuditoriaCaptura(), new ContextoFixo(tenant));
    }

    private async Task<MySqlConnection> AbrirAsync()
    {
        var cs = Environment.GetEnvironmentVariable(VariavelConexao);
        Skip.If(string.IsNullOrWhiteSpace(cs), $"Tier B omitido: defina {VariavelConexao}.");
        var conn = new MySqlConnection(cs);
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(8));
            await conn.OpenAsync(cts.Token);
            return conn;
        }
        catch (Exception ex)
        {
            await conn.DisposeAsync();
            Skip.If(true, $"Tier B omitido: conexão MySQL indisponível ({ex.Message}).");
            throw;
        }
    }

    private static async Task GarantirSchemaAsync(MySqlConnection conn)
    {
        await using var cmd = new MySqlCommand("""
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
            """, conn);
        await cmd.ExecuteNonQueryAsync();

        // Triggers são aplicados por migrate-auditoria. CREATE TRIGGER no RDS exige log_bin_trust_function_creators.
    }

    private static async Task<long> ScalarAsync(MySqlConnection conn, string sql)
    {
        await using var cmd = new MySqlCommand(sql, conn);
        return Convert.ToInt64(await cmd.ExecuteScalarAsync());
    }

    private sealed class TenantAud : ICondominioContext
    {
        public TenantAud(uint id) => IdCondominio = id;
        public uint? IdCondominio { get; private set; }
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
        public void Clear() => IdCondominio = null;
        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException();
    }

    private sealed class ContextoFixo : IAuditoriaContexto
    {
        public ContextoFixo(uint tenant) => IdCondominio = tenant;
        public bool TemHttpContext => true;
        public uint? IdPessoa => 1;
        public uint? IdCondominio { get; }
        public uint? IdPerfil => 1;
        public uint? IdVinculo => null;
        public OrigemOperacaoAuditoria Origem => OrigemOperacaoAuditoria.Web;
        public string? Ip => "127.0.0.1";
        public Task ResolverAsync(CancellationToken ct = default) => Task.CompletedTask;
    }
}
