using AppCondominium.Application.DTOs;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AppCondominium.API.Tests;

public class EncomendaNotificacaoTests
{
    [Fact]
    public async Task Receber_com_email_ativo_enfileira_notificacao()
    {
        await using var db = await CriarBaseComEmailAsync(emailAtivoRecebida: true);
        var stack = CriarStack(db);
        var enc = await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100,
            Transportadora = "Correios"
        }, 50, CancellationToken.None);

        var registro = await db.EncomendaNotificacaoEmail.SingleAsync();
        Assert.Equal(EncomendaNotificacaoSituacao.PendenteEnfileiramento, registro.Situacao);

        await stack.Notificacoes.ReprocessarEnfileiramentosPendentesAsync();
        await db.Entry(registro).ReloadAsync();
        Assert.Equal(EncomendaNotificacaoSituacao.Enfileirado, registro.Situacao);

        var fila = await db.EmailQueues.SingleAsync();
        Assert.Equal("morador@teste.local", fila.Destinatario);
        Assert.Contains(enc.CodigoEncomenda!, fila.Assunto);
        Assert.Contains("Encomenda recebida", fila.Assunto);
        Assert.Contains("Correios", fila.Corpo);
        Assert.DoesNotContain("MG123", fila.Corpo);
    }

    [Fact]
    public async Task Receber_email_desabilitado_nao_cria_fila()
    {
        await using var db = await CriarBaseComEmailAsync(emailAtivoRecebida: false);
        var stack = CriarStack(db);
        await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        var registro = await db.EncomendaNotificacaoEmail.SingleAsync();
        Assert.Equal(EncomendaNotificacaoSituacao.PendenteEnfileiramento, registro.Situacao);
        Assert.Equal(0, await db.EmailQueues.CountAsync());

        await stack.Notificacoes.ReprocessarEnfileiramentosPendentesAsync();
        await db.Entry(registro).ReloadAsync();
        Assert.Equal(EncomendaNotificacaoSituacao.Ignorado, registro.Situacao);
    }

    [Fact]
    public async Task Notificar_duplicada_nao_duplica_fila()
    {
        await using var db = await CriarBaseComEmailAsync(emailAtivoRecebida: true);
        var stack = CriarStack(db);
        var enc = await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        await stack.Notificacoes.ReprocessarEnfileiramentosPendentesAsync();
        await stack.Notificacoes.NotificarRecebidaAsync(enc.IdGuardaEncomenda!.Value);
        await stack.Notificacoes.NotificarRecebidaAsync(enc.IdGuardaEncomenda!.Value);

        Assert.Equal(1, await db.EncomendaNotificacaoEmail.CountAsync());
        Assert.Equal(1, await db.EmailQueues.CountAsync());
    }

    [Fact]
    public async Task Reprocessamento_recupera_pendente_sem_nova_acao_porteiro()
    {
        await using var db = await CriarBaseComEmailAsync(emailAtivoRecebida: true);
        var stack = CriarStack(db);
        var enc = await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        db.EmailQueues.RemoveRange(db.EmailQueues);
        await db.SaveChangesAsync();

        var registro = await db.EncomendaNotificacaoEmail.SingleAsync();
        registro.Situacao = EncomendaNotificacaoSituacao.PendenteEnfileiramento;
        registro.IdEmailQueue = null;
        await db.SaveChangesAsync();

        var n = await stack.Notificacoes.ReprocessarEnfileiramentosPendentesAsync();
        Assert.Equal(1, n);
        Assert.Equal(1, await db.EmailQueues.CountAsync());
        await db.Entry(registro).ReloadAsync();
        Assert.Equal(EncomendaNotificacaoSituacao.Enfileirado, registro.Situacao);
    }

    [Fact]
    public async Task Retirada_por_terceiro_notifica_destinatario_original()
    {
        await using var db = await CriarBaseComEmailAsync(emailAtivoRecebida: true, emailAtivoRetirada: true);
        var stack = CriarStack(db);
        var enc = await stack.Encomendas.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        var auth = await stack.Encomendas.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 50, viaPortaria: true);

        db.EmailQueues.RemoveRange(db.EmailQueues);
        db.EncomendaNotificacaoEmail.RemoveRange(db.EncomendaNotificacaoEmail);
        await db.SaveChangesAsync();

        await stack.Encomendas.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria",
            DocumentoRetirante = "MG123",
            IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada
        }, 50);

        await stack.Notificacoes.ReprocessarEnfileiramentosPendentesAsync();
        var fila = await db.EmailQueues.SingleAsync();
        Assert.Equal("morador@teste.local", fila.Destinatario);
        Assert.Contains("Encomenda retirada", fila.Assunto);
        Assert.DoesNotContain("Maria", fila.Corpo);
        Assert.DoesNotContain("MG123", fila.Corpo);
    }

    private static (EncomendaService Encomendas, EncomendaNotificacaoService Notificacoes) CriarStack(AppDbContext db)
    {
        var tenant = new TenantFixo(1);
        var prefs = new PreferenciaNotificacaoService(db);
        var notificacoes = new EncomendaNotificacaoService(
            db, tenant, prefs, new FilaEmailQueuePump(), NullLogger<EncomendaNotificacaoService>.Instance);
        var push = new EncomendaNotificacaoPushService(
            db, tenant, prefs, new FcmFakeClient(), NullLogger<EncomendaNotificacaoPushService>.Instance);
        var encomendas = new EncomendaService(
            db, tenant, notificacoes, push, NullLogger<EncomendaService>.Instance);
        return (encomendas, notificacoes);
    }

    private static async Task<AppDbContext> CriarBaseComEmailAsync(
        bool emailAtivoRecebida = true, bool emailAtivoRetirada = true)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "Residencial Teste" });
        db.Bloco.Add(new Bloco { IdBloco = 5, IdCondominio = 1, Descricao = "Bloco A" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, IdBloco = 5, Numero = 101 });
        db.Pessoa.Add(new Pessoa { IdPessoa = 20, Nome = "Porteiro", CPFCNPJ = "39053344705" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 30, Nome = "Morador", CPFCNPJ = "52998224725" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Outro Porteiro", CPFCNPJ = "11144477735" });
        db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 30, Email = "morador@teste.local" });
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
            new PreferenciaNotificacaoAtualizacaoDto("ENCOMENDA_RECEBIDA", true, emailAtivoRecebida),
            new PreferenciaNotificacaoAtualizacaoDto("ENCOMENDA_RETIRADA", true, emailAtivoRetirada)
        ]);

        return db;
    }

    internal sealed class FilaEmailQueuePump : IEmailQueuePump
    {
        public void Pulse() { }
        public Task WaitAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }

    internal sealed class FcmFakeClient : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default)
            => Task.FromResult(new FcmSendResult(true, "msg-test", false, null));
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