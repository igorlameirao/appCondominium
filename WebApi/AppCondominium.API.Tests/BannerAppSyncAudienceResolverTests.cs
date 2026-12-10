using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Sync;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using Xunit;
using Xunit.Abstractions;

namespace AppCondominium.API.Tests;

public sealed class BannerAppSyncAudienceResolverTests(ITestOutputHelper output)
{
    private const string VariavelConexao = "APP_TEST_MYSQL_CONNECTION";
    [Fact]
    public async Task Inclui_pessoa_com_IdPerfil_nulo_quando_segmentacao_desligada()
    {
        await using var env = await Ctx.CriarAsync();
        env.Db.AppBanner.Add(new AppBanner
        {
            IdBanner = 1,
            IdCondominio = 1,
            Situacao = AppBannerSituacao.Vigente,
            Formato = AppBannerFormato.ModeloPronto,
            Titulo = "T",
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddHours(-1),
            DataFim = DateTime.UtcNow.AddDays(7),
            IdPessoaCriador = 1,
            DataHoraCriacao = DateTime.UtcNow,
            SegmentacaoAtiva = false,
            OrdemPrioridade = 1,
        });
        env.Db.Pessoa.Add(new Pessoa { IdPessoa = 42, Nome = "Morador" });
        env.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 1,
            IdCondominio = 1,
            IdPessoa = 42,
            CodigoPapelVinculo = 3,
            IdPerfil = null,
            DataInicio = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-1)),
            DataFim = null,
        });
        await env.Db.SaveChangesAsync();

        var resolver = new BannerAppSyncAudienceResolver(env.Db);
        var elegiveis = await resolver.ResolverPessoasElegiveisAsync(1, CancellationToken.None);

        Assert.Contains(42u, elegiveis);
    }

    /// <summary>Evidência RDS: vínculos ativos sem IdPerfil (afetados pelo bug do resolver antigo).</summary>
    [SkippableFact]
    public async Task Rds_condominio_1_vinculos_ativos_e_tokens_fcm()
    {
        var cs = Environment.GetEnvironmentVariable(VariavelConexao);
        Skip.If(string.IsNullOrWhiteSpace(cs), $"Defina {VariavelConexao}.");

        var conn = new MySqlConnection(cs);
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(8));
            await conn.OpenAsync(cts.Token);
        }
        catch (Exception ex)
        {
            await conn.DisposeAsync();
            Skip.If(true, $"RDS indisponível neste ambiente ({ex.Message}).");
            return;
        }

        await using var _ = conn;

        await using (var cmd = new MySqlCommand("""
            SELECT COUNT(*) FROM PessoaVinculo v
            WHERE v.IdCondominio = 1 AND v.IdPessoa IS NOT NULL
              AND (v.DataFim IS NULL OR v.DataFim >= UTC_DATE())
              AND v.DataInicio <= UTC_DATE()
              AND v.IdPerfil IS NULL
            """, conn))
        {
            var semPerfil = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            output.WriteLine($"Vínculos ativos IdCondominio=1 com IdPerfil NULL: {semPerfil}");
            Assert.True(semPerfil >= 0);
        }

        await using (var cmd = new MySqlCommand("""
            SELECT COUNT(DISTINCT d.IdPessoa)
            FROM PessoaDispositivoPush d
            INNER JOIN PessoaVinculo v ON v.IdPessoa = d.IdPessoa AND v.IdCondominio = 1
            WHERE d.Situacao = 'Ativo' AND d.FcmToken IS NOT NULL AND TRIM(d.FcmToken) <> ''
              AND (v.DataFim IS NULL OR v.DataFim >= UTC_DATE()) AND v.DataInicio <= UTC_DATE()
            """, conn))
        {
            var comToken = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            output.WriteLine($"Pessoas distintas com token FCM ativo (condomínio 1): {comToken}");
        }

        await using (var cmd = new MySqlCommand("""
            SELECT Revision FROM CondominioAppSyncRevision
            WHERE IdCondominio = 1 AND CodigoModulo = 'banners'
            """, conn))
        {
            var rev = await cmd.ExecuteScalarAsync();
            output.WriteLine($"CondominioAppSyncRevision banners revision: {rev}");
        }
    }

    private sealed class Ctx(SqliteConnection conexao, TenantMutavel tenant, AppDbContext db) : IAsyncDisposable
    {
        public AppDbContext Db { get; } = db;

        public static async Task<Ctx> CriarAsync()
        {
            var conexao = new SqliteConnection("Data Source=:memory:");
            await conexao.OpenAsync();
            var tenant = new TenantMutavel(1);
            var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options;
            var db = new AppDbContext(options, tenant);
            await db.Database.EnsureCreatedAsync();
            db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "A" });
            await db.SaveChangesAsync();
            return new Ctx(conexao, tenant, db);
        }

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            await conexao.DisposeAsync();
        }
    }

    private sealed class TenantMutavel(uint id) : ICondominioContext
    {
        public uint? IdCondominio => id;
        public void SetCondominio(uint idCondominio) { }
        public void Clear() { }
        public uint RequireTenantId() => id;
    }
}