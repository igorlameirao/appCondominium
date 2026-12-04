using AppCondominium.Application.DTOs;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AppCondominium.API.Tests;

public class EncomendaNotificacaoPushTests
{
    [Fact]
    public async Task Receber_com_push_ativo_registra_outbox_e_envia_por_dispositivo()
    {
        await using var db = await CriarBaseAsync(pushAtivo: true);
        var stack = CriarStack(db, new FcmFakeClient());
        await stack.Dispositivos.RegistrarOuAtualizarAsync(30, Guid.NewGuid().ToString(), "token-teste", "Android");

        var enc = await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        Assert.Equal(1, await db.EncomendaNotificacaoPush.CountAsync());
        await stack.Push.ReprocessarPendentesAsync();
        var outbox = await db.EncomendaNotificacaoPush.SingleAsync();
        Assert.Equal(EncomendaNotificacaoPushSituacao.Concluido, outbox.Situacao);
        var linha = await db.EncomendaNotificacaoPushDispositivo.SingleAsync();
        Assert.Equal(EncomendaNotificacaoPushDispositivoSituacao.AceitoFcm, linha.Situacao);
        Assert.NotNull(linha.FcmMessageId);
        Assert.Equal(enc.IdGuardaEncomenda, stack.FakeFcm.UltimoIdEncomenda);
    }

    [Fact]
    public async Task Push_desabilitado_nas_preferencias_ignora_outbox()
    {
        await using var db = await CriarBaseAsync(pushAtivo: false);
        var stack = CriarStack(db, new FcmFakeClient());
        await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        await stack.Push.ReprocessarPendentesAsync();
        var outbox = await db.EncomendaNotificacaoPush.SingleAsync();
        Assert.Equal(EncomendaNotificacaoPushSituacao.Ignorado, outbox.Situacao);
        Assert.Equal(0, await db.EncomendaNotificacaoPushDispositivo.CountAsync());
    }

    [Fact]
    public async Task Reenvio_nao_duplica_aceito_fcm()
    {
        await using var db = await CriarBaseAsync(pushAtivo: true);
        var fake = new FcmFakeClient();
        var stack = CriarStack(db, fake);
        await stack.Dispositivos.RegistrarOuAtualizarAsync(30, Guid.NewGuid().ToString(), "token-a", "Android");

        await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        await stack.Push.ReprocessarPendentesAsync();
        fake.ContagemEnvios = 0;
        var outbox = await db.EncomendaNotificacaoPush.SingleAsync();
        outbox.Situacao = EncomendaNotificacaoPushSituacao.Parcial;
        await db.SaveChangesAsync();

        await stack.Push.ReprocessarPendentesAsync();
        Assert.Equal(0, fake.ContagemEnvios);
    }

    private static (
        EncomendaService Encomendas,
        EncomendaNotificacaoPushService Push,
        PessoaDispositivoPushService Dispositivos,
        FcmFakeClient FakeFcm) CriarStack(AppDbContext db, FcmFakeClient fcm)
    {
        var tenant = new TenantFixo(1);
        var prefs = new PreferenciaNotificacaoService(db);
        var notificacoes = new EncomendaNotificacaoService(
            db, tenant, prefs, new EncomendaNotificacaoTests.FilaEmailQueuePump(), NullLogger<EncomendaNotificacaoService>.Instance);
        var push = new EncomendaNotificacaoPushService(
            db, tenant, prefs, fcm, NullLogger<EncomendaNotificacaoPushService>.Instance);
        var dispositivos = new PessoaDispositivoPushService(db);
        var encomendas = new EncomendaService(
            db, tenant, notificacoes, push, NullLogger<EncomendaService>.Instance);
        return (encomendas, push, dispositivos, fcm);
    }

    private static async Task<AppDbContext> CriarBaseAsync(bool pushAtivo)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Residencial Teste" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, Numero = 101 });
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Porteiro", CPFCNPJ = "39053344705" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 30, Nome = "Morador", CPFCNPJ = "52998224725" });
        db.PapelVinculo.Add(new PapelVinculo { CodigoPapelVinculo = PapelVinculoCodigos.Morador, Descricao = "Morador", EscopoPapel = EscopoPapelVinculo.Unidade });
        db.PapelVinculo.Add(new PapelVinculo { CodigoPapelVinculo = PapelVinculoCodigos.Funcionario, Descricao = "Func", EscopoPapel = EscopoPapelVinculo.Condominio });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 100,
            IdPessoa = 30,
            IdCondominio = 1,
            IdUnidade = 10,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0
        });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 200,
            IdPessoa = 50,
            IdCondominio = 1,
            CodigoPapelVinculo = PapelVinculoCodigos.Funcionario,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0
        });
        await db.SaveChangesAsync();

        var prefs = new PreferenciaNotificacaoService(db);
        await prefs.SalvarAsync(30,
        [
            new PreferenciaNotificacaoAtualizacaoDto("ENCOMENDA_RECEBIDA", pushAtivo, false),
            new PreferenciaNotificacaoAtualizacaoDto("ENCOMENDA_RETIRADA", pushAtivo, false)
        ]);

        return db;
    }

    private sealed class FcmFakeClient : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public int ContagemEnvios { get; set; }
        public ulong? UltimoIdEncomenda { get; private set; }

        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default)
        {
            ContagemEnvios++;
            UltimoIdEncomenda = request.IdGuardaEncomenda;
            return Task.FromResult(new FcmSendResult(true, "msg-test", false, null));
        }
    }

    private sealed class FilaEmailTestSender : IEmailSender
    {
        private readonly AppDbContext _db;
        public FilaEmailTestSender(AppDbContext db) => _db = db;
        public Task<long> EnviarAsync(EmailMessage mensagem, CancellationToken ct = default) => Task.FromResult(0L);
    }

    private sealed class TenantFixo : ICondominioContext
    {
        public TenantFixo(uint id) => IdCondominio = id;
        public uint? IdCondominio { get; private set; }
        public void Clear() => IdCondominio = 0;
        public uint RequireTenantId() => IdCondominio ?? 0;
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
    }
}