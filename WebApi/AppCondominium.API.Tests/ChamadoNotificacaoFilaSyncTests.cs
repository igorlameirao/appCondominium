using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Chamado;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;

namespace AppCondominium.API.Tests;

/// <summary>
/// Regressão da sincronização entrega ↔ emailqueue: consultas relacionais (SQLite) e isolamento de falhas.
/// InMemory não reproduz collations MySQL; aqui validamos ausência de JOIN por chave no SQL e o comportamento Ordinal.
/// </summary>
public class ChamadoNotificacaoFilaSyncTests
{
    [Fact]
    public void Consultas_sincronizacao_nao_comparam_ChaveIdempotencia_entre_tabelas_no_sql()
    {
        using var conexao = new SqliteConnection("Data Source=:memory:");
        conexao.Open();
        var tenant = new CondominioContext();
        tenant.SetCondominio(1);
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options;
        using var db = new AppDbContext(options, tenant);
        db.Database.EnsureCreated();

        var sqlEntregas = ChamadoNotificacaoFilaSync.ConsultarEntregasEnfileiradas(db, 10).ToQueryString();
        var sqlFilas = ChamadoNotificacaoFilaSync.ConsultarFilasPorIds(db, [1L, 2L]).ToQueryString();

        Assert.DoesNotContain("JOIN", sqlEntregas, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("ChamadoNotificacaoEntrega", sqlFilas, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("IdEmailQueue", sqlEntregas, StringComparison.Ordinal);
        Assert.Contains("emailqueue", sqlFilas, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Sqlite_sincroniza_por_IdEmailQueue_quando_chaves_ordinal_coincidem()
    {
        await using var ambiente = await AmbienteSqlite.CriarAsync();
        var chave = "CHAM|42|E";
        var fila = new EmailQueue
        {
            Destinatario = "a@b.com",
            Assunto = "Teste",
            Corpo = "Corpo",
            ChaveIdempotencia = chave,
            Status = EmailQueueStatus.Enviado,
            UltimaTentativa = new DateTime(2025, 6, 1, 12, 0, 0, DateTimeKind.Utc)
        };
        ambiente.Db.EmailQueues.Add(fila);
        await ambiente.Db.SaveChangesAsync();

        ambiente.Db.ChamadoNotificacaoEntrega.Add(new()
        {
            IdChamadoNotificacaoEntrega = 1,
            IdCondominio = 1,
            IdChamado = 1,
            IdChamadoHistorico = 1,
            CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = 10,
            ChaveIdempotencia = chave,
            Situacao = E.Enfileirado,
            IdEmailQueue = fila.Id,
            DataCriacao = DateTime.UtcNow
        });
        await ambiente.Db.SaveChangesAsync();

        await ambiente.Entregas.SincronizarFilaParaTestesAsync(10);
        var entrega = await ambiente.Db.ChamadoNotificacaoEntrega.SingleAsync();
        Assert.Equal(E.Concluido, entrega.Situacao);
        Assert.Equal(fila.UltimaTentativa, entrega.DataUltimaTentativa);
    }

    [Fact]
    public async Task Sqlite_nao_sincroniza_quando_chaves_divergem_ordinal_mesmo_IdEmailQueue()
    {
        await using var ambiente = await AmbienteSqlite.CriarAsync();
        var fila = new EmailQueue
        {
            Destinatario = "a@b.com",
            Assunto = "Teste",
            Corpo = "Corpo",
            ChaveIdempotencia = "CHAM|42|E",
            Status = EmailQueueStatus.Enviado
        };
        ambiente.Db.EmailQueues.Add(fila);
        await ambiente.Db.SaveChangesAsync();

        ambiente.Db.ChamadoNotificacaoEntrega.Add(new()
        {
            IdChamadoNotificacaoEntrega = 1,
            IdCondominio = 1,
            IdChamado = 1,
            IdChamadoHistorico = 1,
            CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = 10,
            ChaveIdempotencia = "CHAM|43|E",
            Situacao = E.Enfileirado,
            IdEmailQueue = fila.Id,
            DataCriacao = DateTime.UtcNow
        });
        await ambiente.Db.SaveChangesAsync();

        await ambiente.Entregas.SincronizarFilaParaTestesAsync(10);
        var entrega = await ambiente.Db.ChamadoNotificacaoEntrega.SingleAsync();
        Assert.Equal(E.Enfileirado, entrega.Situacao);
    }

    [Fact]
    public async Task Falha_em_SincronizarFilaAsync_nao_impede_reprocessamento_de_pendentes()
    {
        await using var ambiente = await AmbienteInMemoryComFalhaSync.CriarAsync();
        var fila = new EmailQueue
        {
            Destinatario = "sync@b.com",
            Assunto = "Sync",
            Corpo = "Corpo",
            ChaveIdempotencia = "CHAM|1|E",
            Status = EmailQueueStatus.Enviado
        };
        ambiente.Db.EmailQueues.Add(fila);
        await ambiente.Db.SaveChangesAsync();
        ambiente.Db.ChamadoNotificacaoEntrega.Add(new()
        {
            IdChamadoNotificacaoEntrega = 100,
            IdCondominio = 1,
            IdChamado = 1,
            IdChamadoHistorico = 1,
            CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = 20,
            ChaveIdempotencia = "CHAM|1|E",
            Situacao = E.Enfileirado,
            IdEmailQueue = fila.Id,
            DataCriacao = DateTime.UtcNow
        });
        await ambiente.Db.SaveChangesAsync();

        ambiente.Db.FalharProximoSaveChanges = true;
        ambiente.Tenant.Clear();
        var processados = await ambiente.Entregas.ReprocessarPendentesAsync();
        Assert.True(processados > 0);
        ambiente.Tenant.SetCondominio(1);
        var push = await ambiente.Db.ChamadoNotificacaoEntrega.SingleAsync(e =>
            e.IdChamadoNotificacaoEntrega == 200);
        Assert.Equal(E.Concluido, push.Situacao);
        var enfileirado = await ambiente.Db.ChamadoNotificacaoEntrega.SingleAsync(e => e.IdChamadoNotificacaoEntrega == 100);
        Assert.Equal(E.Enfileirado, enfileirado.Situacao);
    }

    private sealed class AmbienteSqlite : IAsyncDisposable
    {
        public SqliteConnection Conexao { get; }
        public CondominioContext Tenant { get; } = new();
        public AppDbContext Db { get; }
        public ChamadoNotificacaoEntregaService Entregas { get; }

        private AmbienteSqlite(SqliteConnection conexao)
        {
            Conexao = conexao;
            Tenant.SetCondominio(1);
            var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options;
            Db = new(options, Tenant);
            Entregas = new(Db, Tenant, new ChamadoAcessoService(Db, new PermissionResolver(Db)),
                new PreferenciaNotificacaoService(Db), new FcmNop(),
                NullLogger<ChamadoNotificacaoEntregaService>.Instance);
        }

        public static async Task<AmbienteSqlite> CriarAsync()
        {
            var conexao = new SqliteConnection("Data Source=:memory:");
            await conexao.OpenAsync();
            var ambiente = new AmbienteSqlite(conexao);
            await ambiente.Db.Database.EnsureCreatedAsync();
            return ambiente;
        }

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            await Conexao.DisposeAsync();
        }
    }

    private sealed class AmbienteInMemoryComFalhaSync : IAsyncDisposable
    {
        public CondominioContext Tenant { get; } = new();
        public DbContextFalhaSync Db { get; }
        public ChamadoNotificacaoEntregaService Entregas { get; }

        private AmbienteInMemoryComFalhaSync()
        {
            Tenant.SetCondominio(1);
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
            Db = new DbContextFalhaSync(options, Tenant);
            var acesso = new ChamadoAcessoService(Db, new PermissionResolver(Db));
            Entregas = new(Db, Tenant, acesso, new PreferenciaNotificacaoService(Db), new FcmNop(),
                NullLogger<ChamadoNotificacaoEntregaService>.Instance);
        }

        public static async Task<AmbienteInMemoryComFalhaSync> CriarAsync()
        {
            var ambiente = new AmbienteInMemoryComFalhaSync();
            var db = ambiente.Db;
            db.CategoriaChamado.Add(new() { IdCategoriaChamado = 1, IdCondominio = 1, Nome = "Manutenção" });
            var agora = DateTime.UtcNow;
            db.Chamado.Add(new()
            {
                IdChamado = 1,
                IdCondominio = 1,
                IdCategoriaChamado = 1,
                Assunto = "Teste",
                Descricao = "Teste",
                LocalProblema = "—",
                Situacao = ChamadoSituacaoCodigos.EmAtendimento,
                Visibilidade = ChamadoVisibilidadeCodigos.Privado,
                IdPessoaAutor = 10,
                DataHoraAbertura = agora,
                DataHoraUltimaMovimentacao = agora
            });
            db.ChamadoHistorico.AddRange(
                new ChamadoHistorico
                {
                    IdChamadoHistorico = 1,
                    IdChamado = 1,
                    IdCondominio = 1,
                    TipoHistorico = ChamadoHistoricoTipos.Abertura,
                    Publicado = true,
                    DataHora = agora
                },
                new ChamadoHistorico
                {
                    IdChamadoHistorico = 2,
                    IdChamado = 1,
                    IdCondominio = 1,
                    TipoHistorico = "ATUALIZACAO_ADMIN",
                    Publicado = true,
                    DataHora = agora
                });
            db.Pessoa.AddRange(new Pessoa { IdPessoa = 10, Nome = "Autor" }, new Pessoa { IdPessoa = 20, Nome = "Seguidor" });
            db.PessoaVinculo.AddRange(
                new PessoaVinculo
                {
                    IdVinculo = 100, IdPessoa = 10, IdCondominio = 1, IdUnidade = 1,
                    CodigoPapelVinculo = PapelVinculoCodigos.Morador, DataInicio = new DateOnly(2024, 1, 1)
                },
                new PessoaVinculo
                {
                    IdVinculo = 200, IdPessoa = 20, IdCondominio = 1, IdUnidade = 2,
                    CodigoPapelVinculo = PapelVinculoCodigos.Morador, DataInicio = new DateOnly(2024, 1, 1)
                });
            db.Unidade.AddRange(
                new Unidade { IdUnidade = 1, IdCondominio = 1, IdBloco = 1, Numero = 101 },
                new Unidade { IdUnidade = 2, IdCondominio = 1, IdBloco = 1, Numero = 102 });
            db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "A" });
            db.PessoaDispositivoPush.Add(new()
            {
                IdPessoa = 10,
                InstalacaoId = Guid.NewGuid().ToString(),
                FcmToken = "token-push",
                Plataforma = PessoaDispositivoPushPlataforma.Android
            });
            db.ChamadoNotificacaoEntrega.Add(new()
            {
                IdChamadoNotificacaoEntrega = 200,
                IdCondominio = 1,
                IdChamado = 1,
                IdChamadoHistorico = 2,
                CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
                Canal = ChamadoNotificacaoCanal.Push,
                IdPessoa = 10,
                ChaveIdempotencia = "CHAM|200|P",
                Situacao = E.Pendente,
                Tentativas = 0,
                DataCriacao = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
            return ambiente;
        }

        public ValueTask DisposeAsync() => Db.DisposeAsync();
    }

    private sealed class DbContextFalhaSync : AppDbContext
    {
        public bool FalharProximoSaveChanges { get; set; }

        public DbContextFalhaSync(DbContextOptions<AppDbContext> options, ICondominioContext tenant) : base(options, tenant) { }

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            if (FalharProximoSaveChanges)
            {
                FalharProximoSaveChanges = false;
                throw new InvalidOperationException("Falha simulada na sincronização da fila.");
            }

            return base.SaveChangesAsync(cancellationToken);
        }
    }

    private sealed class FcmNop : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default) =>
            Task.FromResult(new FcmSendResult(true, "msg-id", false, null));
    }
}