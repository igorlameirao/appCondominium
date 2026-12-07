using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Chamado;
using AppCondominium.Infrastructure.Services.Email;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;

namespace AppCondominium.API.Tests;

public class ChamadoEmailFilaConteudoTests
{
    [Fact]
    public async Task Sqlite_arquivo_nova_fila_persiste_CorpoHtml_no_banco_relacional()
    {
        var arquivo = Path.Combine(Path.GetTempPath(), $"cham-email-{Guid.NewGuid():N}.db");
        try
        {
            await using var ambiente = await Ambiente.CriarSqliteArquivoAsync(arquivo);
            const string chave = "CHAM|90|E";
            var fila = new EmailQueue { ChaveIdempotencia = chave };
            await ChamadoEmailFilaConteudo.PreencherFilaComTemplateAsync(
                ambiente.Db, fila, 1, 10, 1, "CHAMADO_ATUALIZACAO_ADMIN", "isaac.morador@example.com", default);
            ambiente.Db.EmailQueues.Add(fila);
            await ambiente.Db.SaveChangesAsync();

            await using var raw = new SqliteConnection($"Data Source={arquivo}");
            await raw.OpenAsync();
            await using var cmd = new SqliteCommand(
                "SELECT CorpoHtml, substr(Corpo, 1, 60), Assunto FROM emailqueue WHERE ChaveIdempotencia = $c", raw);
            cmd.Parameters.AddWithValue("$c", chave);
            await using var reader = await cmd.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync());
            Assert.Equal(1L, reader.GetInt64(0));
            var corpo = reader.GetString(1);
            var assunto = reader.GetString(2);
            Assert.Contains("<!DOCTYPE html>", corpo, StringComparison.OrdinalIgnoreCase);
            Assert.Contains(" — CHAM-1 — AppCondominium", assunto);
        }
        finally
        {
            try { File.Delete(arquivo); } catch { /* temp */ }
        }
    }

    [Fact]
    public async Task Enfileirar_reaproveita_fila_legada_e_grava_html_institucional()
    {
        await using var ambiente = await Ambiente.CriarAsync();
        const string chave = "CHAM|77|E";
        var filaLegada = new EmailQueue
        {
            Destinatario = "isaac.morador@example.com",
            Assunto = "Chamado — atualização (CHAM-1)",
            Corpo = "Há uma movimentação no chamado CHAM-1.\nAcesse a seção Chamados no AppCondominium para consultar os detalhes.",
            CorpoHtml = false,
            ChaveIdempotencia = chave,
            Status = EmailQueueStatus.Pendente,
            DataCriacao = new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc)
        };
        ambiente.Db.EmailQueues.Add(filaLegada);
        ambiente.Db.ChamadoNotificacaoEntrega.Add(new()
        {
            IdChamadoNotificacaoEntrega = 77,
            IdCondominio = 1,
            IdChamado = 1,
            IdChamadoHistorico = 2,
            CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = 10,
            ChaveIdempotencia = chave,
            Situacao = E.Pendente,
            Tentativas = 0,
            DataCriacao = DateTime.UtcNow
        });
        await ambiente.Db.SaveChangesAsync();

        ambiente.Tenant.Clear();
        await ambiente.Entregas.ReprocessarPendentesAsync();

        var fila = await ambiente.Db.EmailQueues.SingleAsync(q => q.ChaveIdempotencia == chave);
        Assert.True(fila.CorpoHtml);
        Assert.Contains("<!DOCTYPE html>", fila.Corpo, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("CHAM-1", fila.Assunto);
        Assert.Contains("AppCondominium", fila.Assunto);
        Assert.DoesNotContain("(CHAM-1)", fila.Assunto);
        Assert.Equal(filaLegada.Id, fila.Id);
        Assert.True(fila.DataCriacao < new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
    }

    [Fact]
    public async Task PreValidador_atualiza_fila_legada_antes_do_envio()
    {
        await using var ambiente = await Ambiente.CriarAsync();
        const string chave = "CHAM|88|E";
        var fila = new EmailQueue
        {
            Destinatario = "isaac.morador@example.com",
            Assunto = "Chamado — atualização (CHAM-1)",
            Corpo = "texto antigo",
            CorpoHtml = false,
            ChaveIdempotencia = chave,
            Status = EmailQueueStatus.Pendente
        };
        ambiente.Db.EmailQueues.Add(fila);
        await ambiente.Db.SaveChangesAsync();
        ambiente.Db.ChamadoNotificacaoEntrega.Add(new()
        {
            IdChamadoNotificacaoEntrega = 88,
            IdCondominio = 1,
            IdChamado = 1,
            IdChamadoHistorico = 2,
            CodigoTipo = "CHAMADO_ATUALIZACAO_ADMIN",
            Canal = ChamadoNotificacaoCanal.Email,
            IdPessoa = 10,
            ChaveIdempotencia = chave,
            Situacao = E.Enfileirado,
            IdEmailQueue = fila.Id,
            DataCriacao = DateTime.UtcNow
        });
        await ambiente.Db.SaveChangesAsync();

        var validador = new ChamadoEmailEnvioPreValidador(ambiente.Db, ambiente.Tenant, ambiente.Acesso, ambiente.Preferencias);
        var filaRastreada = await ambiente.Db.EmailQueues.SingleAsync(q => q.Id == fila.Id);
        var resultado = await validador.ValidarAsync(filaRastreada, default);

        Assert.Equal(EmailEnvioPreValidacaoAcao.Permitir, resultado.Acao);
        Assert.True(filaRastreada.CorpoHtml);
        Assert.Contains(TransactionalEmailLayout.NomeProduto, filaRastreada.Corpo);
        Assert.Contains(" — CHAM-1 — AppCondominium", filaRastreada.Assunto);
    }

    private sealed class Ambiente : IAsyncDisposable
    {
        public CondominioContext Tenant { get; } = new();
        public AppDbContext Db { get; }
        public ChamadoAcessoService Acesso { get; }
        public PreferenciaNotificacaoService Preferencias { get; }
        public ChamadoNotificacaoEntregaService Entregas { get; }

        private SqliteConnection? _conexaoArquivo;

        private Ambiente()
        {
            Tenant.SetCondominio(1);
            Db = new(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options, Tenant);
            Acesso = new(Db, new PermissionResolver(Db));
            Preferencias = new(Db);
            Entregas = new(Db, Tenant, Acesso, Preferencias, new FcmNop(), NullLogger<ChamadoNotificacaoEntregaService>.Instance);
        }

        private Ambiente(CondominioContext tenant, AppDbContext db, SqliteConnection conexaoArquivo)
        {
            Tenant = tenant;
            Db = db;
            _conexaoArquivo = conexaoArquivo;
            Acesso = new(Db, new PermissionResolver(Db));
            Preferencias = new(Db);
            Entregas = new(Db, Tenant, Acesso, Preferencias, new FcmNop(), NullLogger<ChamadoNotificacaoEntregaService>.Instance);
        }

        public static async Task<Ambiente> CriarSqliteArquivoAsync(string caminhoArquivo)
        {
            var conexao = new SqliteConnection($"Data Source={caminhoArquivo}");
            await conexao.OpenAsync();
            var tenant = new CondominioContext();
            tenant.SetCondominio(1);
            var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options, tenant);
            await db.Database.EnsureCreatedAsync();
            var ambiente = new Ambiente(tenant, db, conexao);
            await ambiente.SeedBasicoAsync();
            return ambiente;
        }

        private async Task SeedBasicoAsync()
        {
            var db = Db;
            db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Condomínio Teste" });
            db.CategoriaChamado.Add(new() { IdCategoriaChamado = 1, IdCondominio = 1, Nome = "Manutenção" });
            var agora = DateTime.UtcNow;
            db.Chamado.Add(new()
            {
                IdChamado = 1,
                IdCondominio = 1,
                IdCategoriaChamado = 1,
                Assunto = "Interfone",
                Descricao = "Detalhe privado",
                LocalProblema = "Portão",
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
            db.Pessoa.Add(new Pessoa { IdPessoa = 10, Nome = "Isaac" });
            db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 10, Email = "isaac.morador@example.com" });
            db.PessoaVinculo.Add(new()
            {
                IdVinculo = 100,
                IdPessoa = 10,
                IdCondominio = 1,
                IdUnidade = 1,
                CodigoPapelVinculo = PapelVinculoCodigos.Morador,
                DataInicio = new DateOnly(2024, 1, 1)
            });
            db.Unidade.Add(new Unidade { IdUnidade = 1, IdCondominio = 1, IdBloco = 1, Numero = 101 });
            db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "A" });
            await db.SaveChangesAsync();
        }

        public static async Task<Ambiente> CriarAsync()
        {
            var ambiente = new Ambiente();
            await ambiente.SeedBasicoAsync();
            return ambiente;
        }

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            if (_conexaoArquivo is not null)
                await _conexaoArquivo.DisposeAsync();
        }
    }

    private sealed class FcmNop : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default) =>
            Task.FromResult(new FcmSendResult(true, "id", false, null));
    }
}