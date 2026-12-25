using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using Xunit;

namespace AppCondominium.API.Tests;

/// <summary>Tier B: saída avulsa, filtro histórico por dia civil, AUTO_INCREMENT e auditoria em MySQL isolado.</summary>
[Trait("Category", "MySqlIntegration")]
public sealed class VeiculoAcessoSaidaAvulsaMySqlIntegracaoTests
{
    private const string VariavelConexao = "APP_TEST_MYSQL_CONNECTION";

    [SkippableFact]
    public async Task MySql_saida_avulsa_sem_unidade_atomica_sem_corrente()
    {
        await using var conn = await AbrirAsync();
        var cs = conn.ConnectionString!;
        const uint tenant = 902_612;
        var placa = "TST" + Guid.NewGuid().ToString("N")[..5].ToUpperInvariant();
        ulong idVeiculo = 0;

        try
        {
            await GarantirAutoIncrementMovimentacaoAsync(conn);

            await using (var db = CriarDb(cs, tenant))
            {
                idVeiculo = await SeedVeiculoAsync(db, tenant, placa);
            }

            await using (var db = CriarDbComAuditoria(cs, tenant))
            {
                var audit = new AuditService(db.GetCaptura()!, db);
                var svc = new VeiculoAcessoService(db, new CadastroNop(), audit, new PermNop());
                var dto = await svc.SaidaAvulsaAsync(
                    new VeiculoSaidaAvulsaRequest
                    {
                        IdVeiculo = (uint)idVeiculo,
                        FinalidadeEntrada = (byte)FinalidadeEntradaVeiculoCodigo.VeiculoCondominio,
                        ConfirmarSaidaAvulsa = true,
                    },
                    1);

                Assert.True(dto.IdVeiculoMovimentacao > 0);
                Assert.True(dto.SaidaAvulsa);
            }

            await using (var check = new MySqlCommand("""
                SELECT COUNT(*) FROM VeiculoMovimentacao WHERE IdCondominio = @c AND IdVeiculo = @v;
                SELECT COUNT(*) FROM VeiculoMovimentacaoHistorico WHERE IdCondominio = @c AND IdVeiculo = @v;
                SELECT COUNT(*) FROM AuditoriaLog WHERE IdCondominio = @c AND Entidade = 'Veiculo' AND EntidadeId = @e AND Acao = 'SAIDA_AVULSA';
                """, conn))
            {
                check.Parameters.AddWithValue("@c", tenant);
                check.Parameters.AddWithValue("@v", idVeiculo);
                check.Parameters.AddWithValue("@e", idVeiculo.ToString());
                await using var reader = await check.ExecuteReaderAsync();
                Assert.True(await reader.ReadAsync());
                Assert.Equal(0, reader.GetInt32(0));
                Assert.True(await reader.NextResultAsync());
                Assert.True(await reader.ReadAsync());
                Assert.Equal(1, reader.GetInt32(0));
                Assert.True(await reader.NextResultAsync());
                Assert.True(await reader.ReadAsync());
                Assert.Equal(1, reader.GetInt32(0));
            }
        }
        finally
        {
            await LimparVeiculoTesteAsync(conn, tenant, idVeiculo);
        }
    }

    [SkippableFact]
    public async Task MySql_get_lock_retorna_tipo_numerico_compativel()
    {
        await using var conn = await AbrirAsync();
        await using var cmd = new MySqlCommand("SELECT GET_LOCK('appcond_veic_mov_test_lock', 1);", conn);
        var scalar = await cmd.ExecuteScalarAsync();
        Assert.True(VeiculoMovimentacaoIdAllocator.ResultadoGetLockIndicaSucesso(scalar));
        await using var rel = new MySqlCommand("SELECT RELEASE_LOCK('appcond_veic_mov_test_lock');", conn);
        await rel.ExecuteScalarAsync();
    }

    [SkippableFact]
    public async Task MySql_filtro_historico_respeita_dia_civil_da_saida()
    {
        await using var conn = await AbrirAsync();
        var cs = conn.ConnectionString!;
        const uint tenant = 902_613;
        var placa = "FLT" + Guid.NewGuid().ToString("N")[..5].ToUpperInvariant();
        ulong idVeiculo = 0;
        ulong idHist22 = 0;
        ulong idHist23 = 0;

        try
        {
            await GarantirAutoIncrementMovimentacaoAsync(conn);
            await using (var db = CriarDb(cs, tenant))
            {
                idVeiculo = await SeedVeiculoAsync(db, tenant, placa);
                idHist22 = await InserirHistoricoAsync(db, tenant, idVeiculo, new DateTime(2026, 12, 22, 15, 0, 0));
                idHist23 = await InserirHistoricoAsync(db, tenant, idVeiculo, new DateTime(2026, 12, 23, 1, 0, 0));
            }

            await using var dbList = CriarDb(cs, tenant);
            var svc = new VeiculoAcessoService(dbList, new CadastroNop(), new AuditNop(), new PermNop());
            var (_, _, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");
            var pagina = await svc.ListarHistoricoAsync(1, 50, null, (uint)idVeiculo, null, de, ate);

            Assert.Contains(pagina.Items, i => i.IdVeiculoMovimentacao == idHist22);
            Assert.DoesNotContain(pagina.Items, i => i.IdVeiculoMovimentacao == idHist23);
        }
        finally
        {
            await LimparHistoricoTesteAsync(conn, tenant, idHist22, idHist23);
            await LimparVeiculoTesteAsync(conn, tenant, idVeiculo);
        }
    }

    private static async Task<MySqlConnection> AbrirAsync()
    {
        var cs = Environment.GetEnvironmentVariable(VariavelConexao);
        Skip.If(string.IsNullOrWhiteSpace(cs), $"Tier B omitido: defina {VariavelConexao}.");
        var conn = new MySqlConnection(cs);
        try
        {
            await conn.OpenAsync();
            return conn;
        }
        catch (Exception ex)
        {
            await conn.DisposeAsync();
            Skip.If(true, $"Tier B omitido: MySQL indisponível ({ex.Message}).");
            throw;
        }
    }

    private static AppDbContext CriarDb(string cs, uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(cs, ServerVersion.Parse("8.4.11-mysql"))
            .Options;
        return new AppDbContext(options, new TenantAud(tenant));
    }

    private static AppDbContext CriarDbComAuditoria(string cs, uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(cs, ServerVersion.Parse("8.4.11-mysql"))
            .Options;
        var captura = new AuditoriaCaptura();
        var contexto = new ContextoFixo(tenant);
        return new AppDbContext(options, new TenantAud(tenant), captura, contexto);
    }

    private static async Task GarantirAutoIncrementMovimentacaoAsync(MySqlConnection conn)
    {
        await using var cmd = new MySqlCommand("""
            SELECT EXTRA FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'VeiculoMovimentacao' AND COLUMN_NAME = 'IdVeiculoMovimentacao';
            """, conn);
        var extra = (await cmd.ExecuteScalarAsync())?.ToString() ?? "";
        Skip.If(!extra.Contains("auto_increment", StringComparison.OrdinalIgnoreCase),
            "Tier B omitido: coluna IdVeiculoMovimentacao sem AUTO_INCREMENT (aplique migration 20261222).");
    }

    private static async Task<ulong> SeedVeiculoAsync(AppDbContext db, uint tenant, string placa)
    {
        if (!await db.Condominio.AnyAsync(c => c.IdCondominio == tenant))
            db.Condominio.Add(new Condominio { IdCondominio = tenant, Nome = "Teste integração veículo" });
        if (!await db.VeiculoModelo.AnyAsync(m => m.IdVeiculoModelo == 1))
            db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Genérico" });
        var v = new Veiculo
        {
            IdCondominio = tenant,
            Placa = placa,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        };
        db.Veiculo.Add(v);
        await db.SaveChangesAsync();
        return v.IdVeiculo;
    }

    private static async Task<ulong> InserirHistoricoAsync(AppDbContext db, uint tenant, ulong idVeiculo, DateTime saida)
    {
        var max = await db.VeiculoMovimentacaoHistorico.IgnoreQueryFilters()
            .Where(h => h.IdCondominio == tenant)
            .MaxAsync(h => (ulong?)h.IdVeiculoMovimentacao) ?? 0;
        var maxMov = await db.VeiculoMovimentacao.IgnoreQueryFilters()
            .Where(h => h.IdCondominio == tenant)
            .MaxAsync(h => (ulong?)h.IdVeiculoMovimentacao) ?? 0;
        var id = Math.Max(max, maxMov) + 1;
        db.VeiculoMovimentacaoHistorico.Add(new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = id,
            IdCondominio = tenant,
            IdVeiculo = (uint)idVeiculo,
            FinalidadeEntrada = 6,
            DataHoraSaida = saida,
            IdPessoaSaida = 1,
        });
        await db.SaveChangesAsync();
        return id;
    }

    private static async Task LimparHistoricoTesteAsync(MySqlConnection conn, uint tenant, params ulong[] ids)
    {
        foreach (var id in ids.Where(i => i > 0))
        {
            await using var cmd = new MySqlCommand(
                "DELETE FROM VeiculoMovimentacaoHistorico WHERE IdCondominio = @c AND IdVeiculoMovimentacao = @id;", conn);
            cmd.Parameters.AddWithValue("@c", tenant);
            cmd.Parameters.AddWithValue("@id", id);
            await cmd.ExecuteNonQueryAsync();
        }
    }

    private static async Task LimparVeiculoTesteAsync(MySqlConnection conn, uint tenant, ulong idVeiculo)
    {
        if (idVeiculo == 0) return;
        await using var cmd = new MySqlCommand("""
            DELETE FROM AuditoriaLog WHERE IdCondominio = @c AND Entidade = 'Veiculo' AND EntidadeId = @e;
            DELETE FROM VeiculoMovimentacaoHistorico WHERE IdCondominio = @c AND IdVeiculo = @v;
            DELETE FROM VeiculoMovimentacao WHERE IdCondominio = @c AND IdVeiculo = @v;
            DELETE FROM Veiculo WHERE IdCondominio = @c AND IdVeiculo = @v;
            """, conn);
        cmd.Parameters.AddWithValue("@c", tenant);
        cmd.Parameters.AddWithValue("@v", idVeiculo);
        cmd.Parameters.AddWithValue("@e", idVeiculo.ToString());
        await cmd.ExecuteNonQueryAsync();
    }

    private sealed class TenantAud(uint id) : ICondominioContext
    {
        public uint? IdCondominio { get; private set; } = id;
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
        public void Clear() => IdCondominio = null;
        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException();
    }

    private sealed class CadastroNop : IVeiculoCadastroService
    {
        public Task<AppCondominium.Application.Common.PagedResult<VeiculoListaDto>> ListarAsync(int page, int pageSize, bool? ativo, uint? idUnidade, string? placa, CancellationToken ct = default) =>
            throw new NotImplementedException();
        public Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default) =>
            throw new NotImplementedException();
        public Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default) =>
            throw new NotImplementedException();
        public Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();
        public Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();
    }

    private sealed class AuditNop : IAuditService
    {
        public void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null) { }
        public Task RegistrarAcaoAsync(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null, CancellationToken ct = default) =>
            Task.CompletedTask;
    }

    private sealed class PermNop : IPermissionResolver
    {
        public Task<bool> HasAsync(uint idPessoa, uint idCondominio, string permissionKey, string acao, CancellationToken ct = default) =>
            Task.FromResult(true);
        public Task<AppCondominium.Application.Authorization.PermissionSnapshot> SnapshotAsync(uint idPessoa, uint idCondominio, CancellationToken ct = default) =>
            Task.FromResult(new AppCondominium.Application.Authorization.PermissionSnapshot(true, "Teste", Array.Empty<string>()));
        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> MatrizPerfilAsync(uint idPerfil, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());
        public Task SaveMatrizPerfilAsync(uint idPerfil, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas, CancellationToken ct = default) =>
            Task.CompletedTask;
        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> ExcecoesAsync(uint idPessoa, uint idCondominio, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());
        public Task SaveExcecoesAsync(uint idPessoa, uint idCondominio, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas, CancellationToken ct = default) =>
            Task.CompletedTask;
    }

    private sealed class ContextoFixo(uint tenant) : IAuditoriaContexto
    {
        public bool TemHttpContext => true;
        public uint? IdPessoa => 1;
        public uint? IdCondominio { get; } = tenant;
        public uint? IdPerfil => 1;
        public uint? IdVinculo => null;
        public OrigemOperacaoAuditoria Origem => OrigemOperacaoAuditoria.Web;
        public string? Ip => "127.0.0.1";
        public Task ResolverAsync(CancellationToken ct = default) => Task.CompletedTask;
    }
}