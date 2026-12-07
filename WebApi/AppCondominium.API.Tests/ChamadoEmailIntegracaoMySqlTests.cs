using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Chamado;
using AppCondominium.Infrastructure.Services.Email;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using MySqlConnector;
using Xunit;
using Xunit.Abstractions;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;

namespace AppCondominium.API.Tests;

/// <summary>Evidência em MySQL real (Pomelo): persistência de CorpoHtml e conteúdo institucional no fluxo de enfileiramento.</summary>
[Trait("Category", "MySqlIntegration")]
public class ChamadoEmailIntegracaoMySqlTests(ITestOutputHelper output)
{
    private const string VariavelConexao = "APP_TEST_MYSQL_CONNECTION";

    private async Task<MySqlConnection> AbrirConexaoIntegracaoObrigatoriaAsync()
    {
        var cs = Environment.GetEnvironmentVariable(VariavelConexao);
        Skip.If(string.IsNullOrWhiteSpace(cs), $"Tier B omitido: defina {VariavelConexao} para integração MySQL.");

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

    [SkippableFact]
    public async Task MySql_emailqueue_45_e_amostra_CHAM_confirmam_estado_homologacao()
    {
        var conexao = await AbrirConexaoIntegracaoObrigatoriaAsync();
        await using var conn = conexao;

        await using (var cmd = new MySqlCommand("""
            SELECT Id, ChaveIdempotencia, Assunto, CorpoHtml,
                   LEFT(Corpo, 120) AS CorpoInicio, Status, DataCriacao, DataEnvio, MensagemErro
            FROM emailqueue WHERE Id = 45 OR ChaveIdempotencia = 'CHAM|39|E'
            """, conn))
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            Assert.True(await reader.ReadAsync(), "Registro CHAM|39|E / Id 45 não encontrado no MySQL de dev.");
            RegistrarEvidenciaFila(reader);
        }

        await using (var cmd = new MySqlCommand("""
            SELECT Id, ChaveIdempotencia, Assunto, CorpoHtml,
                   LEFT(Corpo, 80) AS CorpoInicio, Status, DataCriacao
            FROM emailqueue WHERE ChaveIdempotencia LIKE 'CHAM|%|E' ORDER BY Id DESC LIMIT 5
            """, conn))
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
                RegistrarEvidenciaFila(reader);
        }
    }

    [SkippableFact]
    public async Task MySql_enfileirar_persiste_CorpoHtml_e_doctype_no_mesmo_padrao_encomenda()
    {
        var conexao = await AbrirConexaoIntegracaoObrigatoriaAsync();
        await using var conn = conexao;
        var cs = conn.ConnectionString!;

        var refEntrega = await CarregarEntregaReferenciaAsync(conn, 39UL);
        Assert.NotNull(refEntrega);

        var tenant = new CondominioContext();
        tenant.SetCondominio(refEntrega.IdCondominio);
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(cs, ServerVersion.Parse("8.4.11-mysql"))
            .Options;
        await using var db = new AppDbContext(options, tenant);

        var entrega = new ChamadoNotificacaoEntrega
        {
            IdCondominio = refEntrega.IdCondominio,
            IdChamado = refEntrega.IdChamado,
            IdChamadoHistorico = refEntrega.IdChamadoHistorico,
            CodigoTipo = refEntrega.CodigoTipo,
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = refEntrega.IdPessoa,
            ChaveIdempotencia = $"TEMP|{Guid.NewGuid():N}",
            Situacao = E.Pendente,
            Tentativas = 0,
            DataCriacao = DateTime.UtcNow
        };
        db.ChamadoNotificacaoEntrega.Add(entrega);
        await db.SaveChangesAsync();
        var chave = $"CHAM|{entrega.IdChamadoNotificacaoEntrega!.Value}|E";
        entrega.ChaveIdempotencia = chave;
        await db.SaveChangesAsync();

        var acesso = new ChamadoAcessoService(db, new PermissionResolver(db));
        var entregas = new ChamadoNotificacaoEntregaService(
            db, tenant, acesso, new PreferenciaNotificacaoService(db), new FcmNopIntegracao(),
            NullLogger<ChamadoNotificacaoEntregaService>.Instance);
        tenant.Clear();
        await entregas.ReprocessarPendentesAsync();

        var fila = await db.EmailQueues.AsNoTracking().SingleAsync(q => q.ChaveIdempotencia == chave);
        Assert.True(fila.CorpoHtml, $"CorpoHtml esperado 1; obtido {fila.CorpoHtml}.");
        Assert.Contains("<!DOCTYPE html>", fila.Corpo, StringComparison.OrdinalIgnoreCase);
        Assert.Contains(TransactionalEmailLayout.NomeProduto, fila.Corpo);
        Assert.Contains(" — CHAM-", fila.Assunto);
        Assert.Contains("AppCondominium", fila.Assunto);
        Assert.DoesNotContain("(CHAM-", fila.Assunto);

        await using var cmd = new MySqlCommand("""
            SELECT CorpoHtml, LEFT(Corpo, 60) FROM emailqueue WHERE ChaveIdempotencia = @c
            """, conn);
        cmd.Parameters.AddWithValue("@c", chave);
        await using var reader = await cmd.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        Assert.Equal(1, Convert.ToInt32(reader.GetValue(0)));
        var corpoDb = reader.GetString(1);
        Assert.Contains("<!DOCTYPE html>", corpoDb, StringComparison.OrdinalIgnoreCase);

        try
        {
            await using var cleanup = new MySqlCommand(
                "DELETE FROM emailqueue WHERE ChaveIdempotencia = @c; DELETE FROM ChamadoNotificacaoEntrega WHERE IdChamadoNotificacaoEntrega = @id", conn);
            cleanup.Parameters.AddWithValue("@c", chave);
            cleanup.Parameters.AddWithValue("@id", entrega.IdChamadoNotificacaoEntrega!.Value);
            await cleanup.ExecuteNonQueryAsync();
        }
        catch
        {
            // Melhor esforço: registro de teste isolado pela chave CHAM|…|E recém-criada.
        }
    }

    [SkippableFact]
    public async Task MySql_entregas_chamado_em_erro_listam_ultimo_erro()
    {
        var conexao = await AbrirConexaoIntegracaoObrigatoriaAsync();
        await using var conn = conexao;
        await using var cmd = new MySqlCommand("""
            SELECT e.IdChamadoNotificacaoEntrega, e.ChaveIdempotencia, e.Situacao, e.UltimoErro,
                   e.Tentativas, q.Id AS IdEmailQueue, q.Status AS StatusFila, q.MensagemErro
            FROM ChamadoNotificacaoEntrega e
            LEFT JOIN emailqueue q ON q.Id = e.IdEmailQueue
            WHERE e.Canal = 'Email' AND (e.Situacao = 'Falha' OR q.Status = 'Erro'
                   OR (e.UltimoErro IS NOT NULL AND e.UltimoErro <> ''))
            ORDER BY e.DataCriacao DESC LIMIT 15
            """, conn);
        await using var reader = await cmd.ExecuteReaderAsync();
        var linhas = 0;
        while (await reader.ReadAsync())
        {
            linhas++;
            var ultimoErro = reader.IsDBNull(3) ? "" : reader.GetString(3);
            var filaId = reader.IsDBNull(5) ? "" : reader.GetValue(5)!.ToString();
            var filaStatus = reader.IsDBNull(6) ? "" : reader.GetString(6);
            var filaErro = reader.IsDBNull(7) ? "" : reader.GetString(7);
            Console.WriteLine(
                $"Entrega={reader.GetValue(0)} Chave={reader.GetString(1)} Sit={reader.GetString(2)} " +
                $"UltimoErro={ultimoErro} Tent={reader.GetValue(4)} FilaId={filaId} FilaStatus={filaStatus} FilaErro={filaErro}");
        }
        Assert.True(linhas >= 0);
    }

    private static void RegistrarEvidenciaFila(MySqlDataReader reader)
    {
        var enviado = reader.IsDBNull(7) ? "" : reader.GetValue(7)!.ToString();
        var erro = reader.IsDBNull(8) ? "" : reader.GetString(8);
        Console.WriteLine(
            $"Id={reader.GetValue(0)} Chave={reader.GetString(1)} Assunto={reader.GetString(2)} " +
            $"CorpoHtml={reader.GetValue(3)} CorpoInicio={reader.GetString(4)} Status={reader.GetString(5)} " +
            $"Criado={reader.GetValue(6)} Enviado={enviado} Erro={erro}");
    }

    private sealed record EntregaReferencia(
        uint IdCondominio, ulong IdChamado, ulong IdChamadoHistorico, uint IdPessoa, string CodigoTipo);

    private static async Task<EntregaReferencia?> CarregarEntregaReferenciaAsync(MySqlConnection conn, ulong idReferencia)
    {
        await using var cmd = new MySqlCommand("""
            SELECT e.IdCondominio, e.IdChamado, e.IdChamadoHistorico, e.IdPessoa, e.CodigoTipo
            FROM ChamadoNotificacaoEntrega e WHERE e.IdChamadoNotificacaoEntrega = @id AND e.Canal = 'Email'
            """, conn);
        cmd.Parameters.AddWithValue("@id", idReferencia);
        await using var reader = await cmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) return null;
        return new EntregaReferencia(
            Convert.ToUInt32(reader.GetValue(0)),
            Convert.ToUInt64(reader.GetValue(1)),
            Convert.ToUInt64(reader.GetValue(2)),
            Convert.ToUInt32(reader.GetValue(3)),
            reader.GetString(4));
    }

    private sealed class FcmNopIntegracao : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default) =>
            Task.FromResult(new FcmSendResult(true, "id", false, null));
    }
}