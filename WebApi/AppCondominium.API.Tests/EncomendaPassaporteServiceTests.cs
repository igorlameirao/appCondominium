using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AppCondominium.API.Tests;

public class EncomendaPassaporteServiceTests
{
    [Fact]
    public async Task Emitir_minhas_encomendas_sem_autorizacao_previa()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Visitante Silva",
            ValidadeHoras = 24
        }, 30);

        Assert.Matches(@"^AC-\d{8}$", emitido.Credencial);
        Assert.Equal("Visitante Silva", emitido.NomeTerceiroExibicao);
        Assert.Single(emitido.Encomendas);

        var validado = await svc.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        await svc.Passaporte.ConfirmarRetiradaPortariaAsync(new ConfirmarRetiradaPassaporteRequest
        {
            SessaoValidacao = validado.SessaoValidacao,
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Visitante Silva"
        }, 50);

        var encDb = await db.GuardaEncomenda.AsNoTracking().SingleAsync(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda);
        Assert.Equal(SituacaoEncomendaCodigos.Retirado, encDb.Situacao);
        Assert.Null(encDb.IdAutorizacaoRetirada);

        var qtdAuth = await db.EncomendaAutorizacaoRetirada.CountAsync();
        Assert.Equal(0, qtdAuth);
    }

    [Fact]
    public async Task Emitir_pontual_retorna_credencial_formato_AC()
    {
        await using var db = await CriarBaseAsync();
        var encomendas = CriarServicos(db);
        var enc = await encomendas.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);
        var auth = await encomendas.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await encomendas.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        Assert.Matches(@"^AC-\d{8}$", emitido.Credencial);
        Assert.Single(emitido.Encomendas);
    }

    [Fact]
    public async Task Reemissao_invalida_credencial_anterior()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var primeiro = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 6
        }, 30);

        var segundo = await svc.Passaporte.ReemitirAsync(primeiro.IdPassaporteRetirada, 30);
        Assert.NotEqual(primeiro.Credencial, segundo.Credencial);

        var antigo = await db.EncomendaPassaporteRetirada.AsNoTracking()
            .SingleAsync(p => p.IdPassaporteRetirada == primeiro.IdPassaporteRetirada);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Substituto, antigo.Situacao);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ValidarCredencialPortariaAsync(
                new ValidarPassaporteRetiradaRequest { Credencial = primeiro.Credencial }, 50));
    }

    [Fact]
    public async Task Validar_cria_sessao_e_confirmar_retira_parcial_mantem_passaporte()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc1 = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var enc2 = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth1 = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc1.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);
        var auth2 = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc2.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth1.IdAutorizacaoRetirada!.Value, auth2.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        var validado = await svc.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        await svc.Passaporte.ConfirmarRetiradaPortariaAsync(new ConfirmarRetiradaPassaporteRequest
        {
            SessaoValidacao = validado.SessaoValidacao,
            IdsGuardaEncomenda = [enc1.IdGuardaEncomenda!.Value],
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria"
        }, 50);

        var pass = await db.EncomendaPassaporteRetirada.AsNoTracking()
            .SingleAsync(p => p.IdPassaporteRetirada == emitido.IdPassaporteRetirada);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Ativo, pass.Situacao);

        var enc2Db = await db.GuardaEncomenda.AsNoTracking().SingleAsync(e => e.IdGuardaEncomenda == enc2.IdGuardaEncomenda);
        Assert.Equal(SituacaoEncomendaCodigos.Pendente, enc2Db.Situacao);
    }

    [Fact]
    public async Task Sessao_nao_reutilizada_na_segunda_confirmacao()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        var validado = await svc.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        await svc.Passaporte.ConfirmarRetiradaPortariaAsync(new ConfirmarRetiradaPassaporteRequest
        {
            SessaoValidacao = validado.SessaoValidacao,
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria"
        }, 50);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ConfirmarRetiradaPortariaAsync(new ConfirmarRetiradaPassaporteRequest
            {
                SessaoValidacao = validado.SessaoValidacao,
                IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
                TipoRetirante = TipoRetiranteCodigos.Terceiro,
                NomeRetirante = "Maria"
            }, 50));
    }

    [Fact]
    public async Task Permanente_reemissao_passaporte_mantem_autorizacao_ativa()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarServicos(db);
        var auth = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdAutorizacao = auth.IdAutorizacaoRetirada,
            ValidadeHoras = 2
        }, 30);

        await svc.Passaporte.ReemitirAsync(emitido.IdPassaporteRetirada, 30);

        var authDb = await db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .SingleAsync(a => a.IdAutorizacaoRetirada == auth.IdAutorizacaoRetirada);
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Ativa, authDb.Situacao);
        Assert.Null(authDb.DataRevogacao);
    }

    [Fact]
    public async Task Permanente_expiracao_passaporte_nao_altera_autorizacao()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarServicos(db);
        var auth = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdAutorizacao = auth.IdAutorizacaoRetirada,
            ValidadeHoras = 2
        }, 30);

        var pass = await db.EncomendaPassaporteRetirada.SingleAsync(p => p.IdPassaporteRetirada == emitido.IdPassaporteRetirada);
        pass.DataValidade = DateTime.UtcNow.AddHours(-1);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ValidarCredencialPortariaAsync(
                new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50));

        var authDb = await db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .SingleAsync(a => a.IdAutorizacaoRetirada == auth.IdAutorizacaoRetirada);
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Ativa, authDb.Situacao);
    }

    [Fact]
    public async Task Permanente_revogacao_autorizacao_impede_uso_do_passaporte()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarServicos(db);
        await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdAutorizacao = auth.IdAutorizacaoRetirada,
            ValidadeHoras = 24
        }, 30);

        await svc.Encomenda.RevogarAutorizacaoAsync(auth.IdAutorizacaoRetirada!.Value, 30);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ValidarCredencialPortariaAsync(
                new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50));
    }

    [Fact]
    public async Task Rate_limit_bloqueia_apos_cinco_tentativas_invalidas()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var agora = DateTime.UtcNow;

        for (var i = 0; i < 5; i++)
        {
            db.EncomendaEvento.Add(new EncomendaEvento
            {
                IdCondominio = 1,
                TipoEvento = EncomendaPassaporteEventoTipos.PassaporteValidacaoFalha,
                DataHoraEvento = agora.AddMinutes(-i),
                IdPessoaAtor = 50,
                Detalhe = "Teste rate limit."
            });
        }
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ValidarCredencialPortariaAsync(
                new ValidarPassaporteRetiradaRequest { Credencial = "AC-00000000" }, 50));
    }

    [Fact]
    public async Task Concorrencia_mesma_sessao_apenas_uma_confirmacao()
    {
        var store = Guid.NewGuid().ToString();
        await using var dbSeed = CriarContexto(store, 1);
        await SeedBaseAsync(dbSeed);

        var svcSeed = CriarServicos(dbSeed);
        var enc = await svcSeed.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svcSeed.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await svcSeed.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        var validado = await svcSeed.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        var req = new ConfirmarRetiradaPassaporteRequest
        {
            SessaoValidacao = validado.SessaoValidacao,
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria"
        };

        async Task<bool> ConfirmarParalelo()
        {
            await using var db = CriarContexto(store, 1);
            var svc = CriarServicos(db);
            try
            {
                await svc.Passaporte.ConfirmarRetiradaPortariaAsync(req, 50);
                return true;
            }
            catch (InvalidOperationException)
            {
                return false;
            }
        }

        var resultados = await Task.WhenAll(ConfirmarParalelo(), ConfirmarParalelo());
        Assert.Equal(1, resultados.Count(r => r));
        Assert.Equal(1, resultados.Count(r => !r));

        await using var dbCheck = CriarContexto(store, 1);
        var encDb = await dbCheck.GuardaEncomenda.AsNoTracking().SingleAsync(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda);
        Assert.Equal(SituacaoEncomendaCodigos.Retirado, encDb.Situacao);
    }

    [Fact]
    public async Task Concorrencia_duas_sessoes_mesma_encomenda_apenas_uma_retira()
    {
        var store = Guid.NewGuid().ToString();
        await using var dbSeed = CriarContexto(store, 1);
        await SeedBaseAsync(dbSeed);

        var svcSeed = CriarServicos(dbSeed);
        var enc = await svcSeed.Encomenda.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svcSeed.Encomenda.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await svcSeed.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        var val1 = await svcSeed.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);
        var val2 = await svcSeed.Passaporte.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        async Task<bool> ConfirmarParalelo(string token)
        {
            await using var db = CriarContexto(store, 1);
            var svc = CriarServicos(db);
            try
            {
                await svc.Passaporte.ConfirmarRetiradaPortariaAsync(new ConfirmarRetiradaPassaporteRequest
                {
                    SessaoValidacao = token,
                    IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
                    TipoRetirante = TipoRetiranteCodigos.Terceiro,
                    NomeRetirante = "Maria"
                }, 50);
                return true;
            }
            catch (InvalidOperationException)
            {
                return false;
            }
        }

        var resultados = await Task.WhenAll(
            ConfirmarParalelo(val1.SessaoValidacao),
            ConfirmarParalelo(val2.SessaoValidacao));

        Assert.Equal(1, resultados.Count(r => r));
        Assert.Equal(1, resultados.Count(r => !r));
    }

    [Fact]
    public async Task Passaporte_outro_condominio_nao_valida()
    {
        await using var db = await CriarBaseAsync();
        var tenant1 = new TenantFixo(1);
        var tenant2 = new TenantFixo(2);
        db.Condominio.Add(new Condominio { IdCondominio = 2, Nome = "B" });
        await db.SaveChangesAsync();

        var encomenda1 = new EncomendaService(db, tenant1, new EncomendaNotificacaoNula(), new EncomendaNotificacaoPushNula(), NullLogger<EncomendaService>.Instance);
        var passaporte1 = new EncomendaPassaporteService(db, tenant1, encomenda1, CriarProtectorTeste());

        var enc = await encomenda1.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await encomenda1.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 30, viaPortaria: false);

        var emitido = await passaporte1.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = [auth.IdAutorizacaoRetirada!.Value],
            ValidadeHoras = 24
        }, 30);

        var passaporte2 = new EncomendaPassaporteService(db, tenant2, encomenda1, CriarProtectorTeste());
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            passaporte2.ValidarCredencialPortariaAsync(
                new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50));
    }

    private static (EncomendaService Encomenda, EncomendaPassaporteService Passaporte) CriarServicos(AppDbContext db)
    {
        var encomenda = new EncomendaService(db, new TenantFixo(1), new EncomendaNotificacaoNula(), new EncomendaNotificacaoPushNula(), NullLogger<EncomendaService>.Instance);
        var passaporte = new EncomendaPassaporteService(db, new TenantFixo(1), encomenda, CriarProtectorTeste());
        return (encomenda, passaporte);
    }

    private static PassaporteCredencialProtector CriarProtectorTeste()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "unit-test-passaporte-key-min-32-chars!!"
            })
            .Build();
        return new PassaporteCredencialProtector(config);
    }

    [Fact]
    public async Task Listar_encomendas_morador_inclui_id_passaporte_ativo()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Visitante",
            ValidadeHoras = 24
        }, 30);

        var lista = await svc.Encomenda.ListarEncomendasMoradorAsync(30, SituacaoEncomendaCodigos.Pendente);
        var row = Assert.Single(lista);
        Assert.True(row.PossuiPassaporteDigitalAtivo);
        Assert.Equal(emitido.IdPassaporteRetirada, row.IdPassaporteRetiradaAtivo);
    }

    [Fact]
    public async Task Consultar_morador_retorna_mesma_credencial_emitida()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Visitante",
            ValidadeHoras = 24
        }, 30);

        var consulta = await svc.Passaporte.ConsultarMoradorAsync(emitido.IdPassaporteRetirada, 30);
        Assert.Equal(emitido.Credencial, consulta.Credencial);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Ativo, consulta.Situacao);

        var porEnc = await svc.Passaporte.ConsultarPorEncomendaMoradorAsync(enc.IdGuardaEncomenda!.Value, 30);
        Assert.Equal(emitido.Credencial, porEnc.Credencial);
    }

    [Fact]
    public async Task Consultar_por_encomenda_sem_permissao_falha()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);

        await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Visitante",
            ValidadeHoras = 24
        }, 30);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.Passaporte.ConsultarPorEncomendaMoradorAsync(enc.IdGuardaEncomenda!.Value, 50));
    }

    [Fact]
    public async Task Consultar_passaporte_cancelado_nao_retorna_credencial()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarServicos(db);
        var enc = await svc.Encomenda.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50);

        var emitido = await svc.Passaporte.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Visitante",
            ValidadeHoras = 24
        }, 30);

        await svc.Passaporte.CancelarAsync(emitido.IdPassaporteRetirada, 30);
        var consulta = await svc.Passaporte.ConsultarMoradorAsync(emitido.IdPassaporteRetirada, 30);
        Assert.Null(consulta.Credencial);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Cancelado, consulta.Situacao);
    }

    private static AppDbContext CriarContexto(string store, uint tenant) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(store).Options, new TenantFixo(tenant));

    private static async Task<AppDbContext> CriarBaseAsync()
    {
        var db = CriarContexto(Guid.NewGuid().ToString(), 1);
        await SeedBaseAsync(db);
        return db;
    }

    private static async Task<AppDbContext> CriarBaseComPessoaAutorizadaAsync()
    {
        var db = await CriarBaseAsync();
        db.Pessoa.Add(new Pessoa { IdPessoa = 60, Nome = "João Autorizado", CPFCNPJ = "12345678909" });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 150,
            IdPessoa = 60,
            IdCondominio = 1,
            IdUnidade = 10,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0
        });
        await db.SaveChangesAsync();
        return db;
    }

    private static async Task SeedBaseAsync(AppDbContext db)
    {
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "A" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, Numero = 101 });
        db.Pessoa.Add(new Pessoa { IdPessoa = 30, Nome = "Morador", CPFCNPJ = "52998224725" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Porteiro", CPFCNPJ = "39053344705" });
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
    }

    private sealed class EncomendaNotificacaoNula : IEncomendaNotificacaoService
    {
        public Task NotificarRecebidaAsync(ulong idGuardaEncomenda, CancellationToken ct = default) => Task.CompletedTask;
        public Task NotificarRetiradaAsync(ulong idGuardaEncomenda, CancellationToken ct = default) => Task.CompletedTask;
        public void RegistrarPendenteEnfileiramento(ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao) { }
        public Task<int> ReprocessarEnfileiramentosPendentesAsync(int maxItens = 20, CancellationToken ct = default) => Task.FromResult(0);
    }

    private sealed class EncomendaNotificacaoPushNula : IEncomendaNotificacaoPushService
    {
        public void RegistrarPendenteEnvio(ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao) { }
        public Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default) => Task.FromResult(0);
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