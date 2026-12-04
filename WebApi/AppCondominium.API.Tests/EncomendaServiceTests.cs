using AppCondominium.Application.Common;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AppCondominium.API.Tests;

public class EncomendaServiceTests
{
    [Fact]
    public async Task Receber_gera_codigo_enc_unico()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);
        Assert.Matches(@"^ENC-\d{4}-\d{6}$", enc.CodigoEncomenda);
        Assert.Equal(SituacaoEncomendaCodigos.Pendente, enc.Situacao);
    }

    [Fact]
    public async Task Receber_persiste_encomenda_e_evento_de_recebimento()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest
        {
            IdUnidade = 10,
            IdVinculoDestinatario = 100
        }, 50, CancellationToken.None);

        var noBanco = await db.GuardaEncomenda.AsNoTracking()
            .SingleAsync(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda);
        Assert.Equal(enc.CodigoEncomenda, noBanco.CodigoEncomenda);

        var evento = await db.EncomendaEvento.AsNoTracking()
            .SingleAsync(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda);
        Assert.Equal(EncomendaEventoTipos.Recebimento, evento.TipoEvento);
    }

    [Fact]
    public async Task Receber_destinatario_invalido_nao_persiste_encomenda()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.ReceberAsync(
            new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 999 }, 50));

        Assert.Equal(0, await db.GuardaEncomenda.CountAsync());
        Assert.Equal(0, await db.EncomendaEvento.CountAsync());
    }

    [Fact]
    public async Task Retirada_terceiro_sem_autorizacao_falha()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value,
            new RetirarEncomendaManualRequest
            {
                TipoRetirante = TipoRetiranteCodigos.Terceiro,
                NomeRetirante = "Visitante",
                DocumentoRetirante = "123"
            }, 50));
    }

    [Fact]
    public async Task Revogacao_somente_criador()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 50, viaPortaria: true);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.RevogarAutorizacaoAsync(auth.IdAutorizacaoRetirada!.Value, 99));

        var revogada = await svc.RevogarAutorizacaoAsync(auth.IdAutorizacaoRetirada!.Value, 50);
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Revogada, revogada.Situacao);
        Assert.NotNull(revogada.DataRevogacao);
    }

    [Fact]
    public async Task Autorizacao_permanente_exige_pessoa_cadastrada()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.CriarAutorizacaoAsync(
            new CriarAutorizacaoRetiradaRequest
            {
                TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
                IdVinculoConcedente = 100,
                NomeTerceiro = "Somente nome",
            }, 30, viaPortaria: false));
    }

    [Fact]
    public async Task Autorizacao_permanente_duplicidade_ativa_falha()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var req = new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        };
        await svc.CriarAutorizacaoAsync(req, 30, viaPortaria: false);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.CriarAutorizacaoAsync(req, 30, viaPortaria: false));
    }

    [Fact]
    public async Task Autorizacao_permanente_grava_nome_do_cadastro()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
            NomeTerceiro = "Nome enviado pelo cliente",
        }, 30, viaPortaria: false);

        Assert.Equal(60u, auth.IdPessoaTerceiro);
        Assert.Equal("João Autorizado", auth.NomeTerceiro);
    }

    [Fact]
    public async Task Autorizacao_permanente_data_hoje_grava_fim_do_dia_civil()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var hoje = DateTime.UtcNow.Date;
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
            DataValidade = hoje,
        }, 50, viaPortaria: true);

        Assert.NotNull(auth.DataValidade);
        Assert.Equal(hoje.Year, auth.DataValidade!.Value.Year);
        Assert.Equal(hoje.Month, auth.DataValidade!.Value.Month);
        Assert.Equal(hoje.Day, auth.DataValidade!.Value.Day);
        Assert.Equal(23, auth.DataValidade!.Value.Hour);
        Assert.Equal(59, auth.DataValidade!.Value.Minute);
    }

    [Fact]
    public async Task Autorizacao_permanente_data_passada_falha()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var ontem = DateTime.UtcNow.Date.AddDays(-1);
        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.CriarAutorizacaoAsync(
            new CriarAutorizacaoRetiradaRequest
            {
                TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
                IdVinculoConcedente = 100,
                IdPessoaTerceiro = 60,
                DataValidade = ontem,
            }, 50, viaPortaria: true));
    }

    [Fact]
    public async Task CriarAutorizacoesPontuais_varias_cria_uma_por_encomenda()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var enc2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);

        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria",
            IdsGuardaEncomenda = new List<ulong> { enc1.IdGuardaEncomenda!.Value, enc2.IdGuardaEncomenda!.Value }
        }, 30, viaPortaria: false);

        Assert.Equal(2, criadas.Count);
        Assert.All(criadas, a => Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Ativa, a.Situacao));
        Assert.Equal(2, await db.EncomendaAutorizacaoRetirada.CountAsync());
    }

    [Fact]
    public async Task CriarAutorizacoesPontuais_inelegivel_nao_persiste_nenhuma()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var enc2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var enc2Entity = await db.GuardaEncomenda.SingleAsync(e => e.IdGuardaEncomenda == enc2.IdGuardaEncomenda);
        enc2Entity.Situacao = SituacaoEncomendaCodigos.Retirado;
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
            {
                IdVinculoConcedente = 100,
                NomeTerceiro = "Maria",
                IdsGuardaEncomenda = new List<ulong> { enc1.IdGuardaEncomenda!.Value, enc2.IdGuardaEncomenda!.Value }
            }, 30, viaPortaria: false));

        Assert.Equal(0, await db.EncomendaAutorizacaoRetirada.CountAsync());
    }

    [Fact]
    public async Task Retirada_parcial_nao_invalida_autorizacao_das_demais()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var enc2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria",
            IdsGuardaEncomenda = new List<ulong> { enc1.IdGuardaEncomenda!.Value, enc2.IdGuardaEncomenda!.Value }
        }, 30, viaPortaria: false);
        var authEnc1 = criadas.Single(a => a.IdGuardaEncomenda == enc1.IdGuardaEncomenda);

        await svc.RetirarManualAsync(enc1.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria",
            DocumentoRetirante = "MG123",
            IdAutorizacaoRetirada = authEnc1.IdAutorizacaoRetirada
        }, 50);

        var authEnc2Sit = await db.EncomendaAutorizacaoRetirada
            .Where(a => a.IdGuardaEncomenda == enc2.IdGuardaEncomenda)
            .Select(a => a.Situacao).SingleAsync();
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Ativa, authEnc2Sit);
    }

    [Fact]
    public async Task Retirada_permanente_confere_nome_cadastro_pessoa()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        await svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "João Autorizado",
            DocumentoRetirante = "MG123",
            IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada
        }, 50);

        var situacao = await db.GuardaEncomenda
            .Where(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda)
            .Select(e => e.Situacao).SingleAsync();
        Assert.Equal(SituacaoEncomendaCodigos.Retirado, situacao);
    }

    [Fact]
    public async Task Retirada_permanente_nome_retirado_pode_diferir_do_cadastro()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        await svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Quem efetivamente retirou",
            NomeAutorizadoReferencia = "João Autorizado",
            DocumentoRetirante = "MG123",
            IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada
        }, 50);

        var nomeSalvo = await db.GuardaEncomenda.Where(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda)
            .Select(e => e.NomeRetirante).SingleAsync();
        Assert.Equal("Quem efetivamente retirou", nomeSalvo);
    }

    [Fact]
    public async Task Retirada_manual_lote_atomica()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);

        var resp = await svc.RetirarManualLoteAsync(new RetirarEncomendaManualLoteRequest
        {
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value],
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            NomeRetirante = "Morador Coletivo",
            DocumentoRetirante = "RG999"
        }, 50);

        Assert.Equal(2, resp.IdsGuardaEncomendaRetiradas.Count);
        var retiradas = await db.GuardaEncomenda.Where(e => e.Situacao == SituacaoEncomendaCodigos.Retirado).CountAsync();
        Assert.Equal(2, retiradas);
    }

    [Fact]
    public async Task Retirada_permanente_sem_id_pessoa_cadastrada_falha()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);

        db.EncomendaAutorizacaoRetirada.Add(new EncomendaAutorizacaoRetirada
        {
            IdAutorizacaoRetirada = 9001,
            IdCondominio = 1,
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Legado só nome",
            Situacao = SituacaoAutorizacaoRetiradaCodigos.Ativa,
            DataCriacao = DateTime.UtcNow,
            IdPessoaCriador = 30,
        });
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
            {
                TipoRetirante = TipoRetiranteCodigos.Terceiro,
                NomeRetirante = "Legado só nome",
                DocumentoRetirante = "MG123",
                IdAutorizacaoRetirada = 9001
            }, 50));
    }

    [Fact]
    public async Task Retirada_pontual_consome_autorizacao()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Maria"
        }, 50, viaPortaria: true);

        await svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Maria",
            DocumentoRetirante = "MG123",
            IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada
        }, 50);

        var situacao = await db.EncomendaAutorizacaoRetirada
            .Where(a => a.IdAutorizacaoRetirada == auth.IdAutorizacaoRetirada)
            .Select(a => a.Situacao).FirstAsync();
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Usada, situacao);
    }

    [Fact]
    public async Task Listar_autorizacoes_morador_e_portaria_executa_no_banco()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
            DataValidade = DateTime.UtcNow.Date.AddDays(7),
        }, 30, viaPortaria: false);

        var morador = await svc.ListarAutorizacoesMoradorAsync(30, CancellationToken.None);
        Assert.Single(morador);

        var portaria = await svc.ListarAutorizacoesPortariaAsync(null, null, CancellationToken.None);
        Assert.Single(portaria);
    }

    [Fact]
    public async Task Contagens_portaria_conta_somente_pendentes()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var pend = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var ret = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.RetirarManualAsync(ret.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            DocumentoRetirante = "52998224725"
        }, 50);

        var c = await svc.ObterContagensEncomendasPortariaAsync(CancellationToken.None);
        Assert.Equal(1, c.Pendentes);
        Assert.Equal(pend.IdGuardaEncomenda, (await svc.ListarPendentesPortariaAsync()).Single().IdGuardaEncomenda);
    }

    [Fact]
    public async Task Listagem_portaria_paginada_filtra_situacao_e_codigo()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var a = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var b = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.RetirarManualAsync(b.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            DocumentoRetirante = "52998224725"
        }, 50);

        var pendentes = await svc.ListarEncomendasPortariaPaginadoAsync(
            1, 20, SituacaoEncomendaCodigos.Pendente, null, null, null, CancellationToken.None);
        Assert.Equal(1, pendentes.TotalCount);
        Assert.Equal(a.IdGuardaEncomenda, pendentes.Items[0].IdGuardaEncomenda);

        var retiradas = await svc.ListarEncomendasPortariaPaginadoAsync(
            1, 20, SituacaoEncomendaCodigos.Retirado, null, null, null, CancellationToken.None);
        Assert.Equal(1, retiradas.TotalCount);

        var codigo = a.CodigoEncomenda!.Substring(0, 6);
        var porCodigo = await svc.ListarEncomendasPortariaPaginadoAsync(
            1, 20, SituacaoEncomendaCodigos.Pendente, null, null, codigo, CancellationToken.None);
        Assert.Equal(1, porCodigo.TotalCount);
    }

    [Fact]
    public async Task Contagens_morador_agrega_pendentes_e_retiradas()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var encP = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var encR = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.RetirarManualAsync(encR.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            DocumentoRetirante = "52998224725"
        }, 50);

        var c = await svc.ObterContagensEncomendasMoradorAsync(30, CancellationToken.None);
        Assert.Equal(1, c.Pendentes);
        Assert.Equal(1, c.Retiradas);
        Assert.Equal(encP.IdGuardaEncomenda, (await svc.ListarEncomendasMoradorAsync(30, SituacaoEncomendaCodigos.Pendente)).Single().IdGuardaEncomenda);
    }

    [Fact]
    public async Task Listagem_paginada_retiradas_filtra_por_data_retirada()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var antiga = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.RetirarManualAsync(antiga.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            DocumentoRetirante = "52998224725"
        }, 50);
        var entity = await db.GuardaEncomenda.SingleAsync(e => e.IdGuardaEncomenda == antiga.IdGuardaEncomenda);
        entity.DataHoraRetirada = DateTime.UtcNow.AddDays(-40);
        await db.SaveChangesAsync();

        var recente = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.RetirarManualAsync(recente.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Destinatario,
            DocumentoRetirante = "52998224725"
        }, 50);

        var de = DateTime.UtcNow.Date.AddDays(-30);
        var ate = DateTime.UtcNow;
        var pagina = await svc.ListarEncomendasMoradorPaginadoAsync(
            30,
            SituacaoEncomendaCodigos.Retirado,
            1,
            20,
            de,
            ate,
            null,
            null,
            CancellationToken.None);

        Assert.Equal(1, pagina.TotalCount);
        Assert.Single(pagina.Items);
        Assert.Equal(recente.IdGuardaEncomenda, pagina.Items[0].IdGuardaEncomenda);
    }

    [Fact]
    public async Task Listagem_paginada_respeita_isolamento_por_vinculo_morador()
    {
        await using var db = await CriarBaseAsync();
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 101,
            IdPessoa = 31,
            IdCondominio = 1,
            IdUnidade = 11,
            CodigoPapelVinculo = PapelVinculoCodigos.Morador,
            DataInicio = new DateOnly(2024, 1, 1),
            Responsavel = 0
        });
        db.Pessoa.Add(new Pessoa { IdPessoa = 31, Nome = "Outro", CPFCNPJ = "71428793860" });
        db.Unidade.Add(new Unidade { IdUnidade = 11, IdCondominio = 1, Numero = 102 });
        await db.SaveChangesAsync();

        var svc = CriarEncomendaService(db);
        await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 11, IdVinculoDestinatario = 101 }, 50);

        var c = await svc.ObterContagensEncomendasMoradorAsync(30, CancellationToken.None);
        Assert.Equal(1, c.Pendentes);

        var lista = await svc.ListarEncomendasMoradorAsync(31, SituacaoEncomendaCodigos.Pendente);
        Assert.Single(lista);
        Assert.Equal((uint)101, lista[0].IdVinculoDestinatario);
    }

    [Fact]
    public async Task Editar_pontual_adiciona_encomenda_e_preserva_usada()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e3 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Visitante",
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false);

        var refId = criadas[0].IdAutorizacaoRetirada!.Value;
        await svc.RetirarManualAsync(e1.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Visitante",
            DocumentoRetirante = "MG1",
            IdAutorizacaoRetirada = criadas.First(a => a.IdGuardaEncomenda == e1.IdGuardaEncomenda).IdAutorizacaoRetirada
        }, 50);

        var detalhe = await svc.EditarAutorizacaoPontualMoradorAsync(new EditarAutorizacaoPontualRetiradaRequest
        {
            IdAutorizacaoReferencia = refId,
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value, e3.IdGuardaEncomenda!.Value]
        }, 30);

        Assert.Contains(detalhe.Encomendas, x => x.IdGuardaEncomenda == e3.IdGuardaEncomenda!.Value);
        Assert.Contains(detalhe.Encomendas, x => x.IdGuardaEncomenda == e1.IdGuardaEncomenda!.Value && x.BloqueadaParaEdicao);
    }

    [Fact]
    public async Task Editar_permanente_altera_somente_validade()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        var fim = DateTime.UtcNow.Date.AddDays(10);
        var det = await svc.EditarAutorizacaoPermanenteMoradorAsync(auth.IdAutorizacaoRetirada!.Value,
            new EditarAutorizacaoPermanenteRequest { SemDataTermino = false, DataValidade = fim }, 30);
        Assert.NotNull(det.DataValidade);
        Assert.Equal(60u, det.IdPessoaTerceiro);
    }

    [Fact]
    public async Task Editar_pontual_outro_morador_negado()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criada = (await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "X",
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false)).Single();

        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.EditarAutorizacaoPontualMoradorAsync(
            new EditarAutorizacaoPontualRetiradaRequest
            {
                IdAutorizacaoReferencia = criada.IdAutorizacaoRetirada!.Value,
                IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value]
            }, 99));
    }

    [Fact]
    public async Task Editar_pontual_bloqueia_nome_apos_primeira_retirada()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var auth = (await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Visitante",
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false)).Single();

        await svc.RetirarManualAsync(enc.IdGuardaEncomenda!.Value, new RetirarEncomendaManualRequest
        {
            TipoRetirante = TipoRetiranteCodigos.Terceiro,
            NomeRetirante = "Visitante",
            DocumentoRetirante = "1",
            IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada
        }, 50);

        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.EditarAutorizacaoPontualMoradorAsync(
            new EditarAutorizacaoPontualRetiradaRequest
            {
                IdAutorizacaoReferencia = auth.IdAutorizacaoRetirada!.Value,
                NomeTerceiro = "Outro Nome",
                IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value]
            }, 30));
    }

    [Fact]
    public async Task Editar_pontual_remove_encomenda_pendente_do_lote()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Visitante",
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false);

        await svc.EditarAutorizacaoPontualMoradorAsync(new EditarAutorizacaoPontualRetiradaRequest
        {
            IdAutorizacaoReferencia = criadas[0].IdAutorizacaoRetirada!.Value,
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value]
        }, 30);

        var auth2 = await db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .SingleAsync(a => a.IdGuardaEncomenda == e2.IdGuardaEncomenda);
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Revogada, auth2.Situacao);
    }

    [Fact]
    public async Task Editar_pontual_invalida_passaporte_e_expira_sessao_pendente()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var pass = CriarPassaporteService(db, svc);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Visitante",
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false);

        var idsAuth = criadas.Select(a => a.IdAutorizacaoRetirada!.Value).ToList();
        var emitido = await pass.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = idsAuth,
            ValidadeHoras = 24
        }, 30);

        var validado = await pass.ValidarCredencialPortariaAsync(
            new ValidarPassaporteRetiradaRequest { Credencial = emitido.Credencial }, 50);

        await svc.EditarAutorizacaoPontualMoradorAsync(new EditarAutorizacaoPontualRetiradaRequest
        {
            IdAutorizacaoReferencia = criadas[0].IdAutorizacaoRetirada!.Value,
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value]
        }, 30);

        var passDb = await db.EncomendaPassaporteRetirada.AsNoTracking()
            .SingleAsync(p => p.IdPassaporteRetirada == emitido.IdPassaporteRetirada);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Cancelado, passDb.Situacao);

        var sessao = await db.EncomendaPassaporteValidacaoSessao.AsNoTracking()
            .SingleAsync(s => s.TokenHash == EncomendaPassaporteCredencialUtil.HashTokenSessao(validado.SessaoValidacao));
        Assert.Equal(SituacaoPassaporteValidacaoSessaoCodigos.Expirada, sessao.Situacao);
    }

  [Fact]
    public async Task Editar_pontual_nao_cancela_passaporte_em_edicao_somente_de_nome()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var pass = CriarPassaporteService(db, svc);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var criadas = await svc.CriarAutorizacoesPontuaisAsync(new CriarAutorizacoesPontuaisRetiradaRequest
        {
            IdVinculoConcedente = 100,
            NomeTerceiro = "Visitante",
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value]
        }, 30, viaPortaria: false);

        var emitido = await pass.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsAutorizacao = criadas.Select(a => a.IdAutorizacaoRetirada!.Value).ToList(),
            ValidadeHoras = 24
        }, 30);

        await svc.EditarAutorizacaoPontualMoradorAsync(new EditarAutorizacaoPontualRetiradaRequest
        {
            IdAutorizacaoReferencia = criadas[0].IdAutorizacaoRetirada!.Value,
            NomeTerceiro = "Visitante Corrigido",
            IdsGuardaEncomenda = [e1.IdGuardaEncomenda!.Value, e2.IdGuardaEncomenda!.Value]
        }, 30);

        var passDb = await db.EncomendaPassaporteRetirada.AsNoTracking()
            .SingleAsync(p => p.IdPassaporteRetirada == emitido.IdPassaporteRetirada);
        Assert.Equal(SituacaoPassaporteRetiradaCodigos.Ativo, passDb.Situacao);
    }

    private static EncomendaService CriarEncomendaService(AppDbContext db) =>
        new(db, new TenantFixo(1), new EncomendaNotificacaoNula(), new EncomendaNotificacaoPushNula(), NullLogger<EncomendaService>.Instance);

    [Fact]
    public async Task Listagem_morador_preenche_autorizacoes_vigentes_em_lote()
    {
        await using var db = await CriarBaseAsync();
        var svc = CriarEncomendaService(db);
        var pass = CriarPassaporteService(db, svc);
        var enc = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);

        var authPontual = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
            IdGuardaEncomenda = enc.IdGuardaEncomenda,
            IdVinculoConcedente = 100,
            NomeTerceiro = "Isaac Teste"
        }, 30, viaPortaria: false);

        await pass.EmitirAsync(new EmitirPassaporteRetiradaRequest
        {
            IdsGuardaEncomenda = [enc.IdGuardaEncomenda!.Value],
            NomeTerceiro = "Bia",
            ValidadeHoras = 24
        }, 30);

        var lista = await svc.ListarEncomendasMoradorAsync(30, SituacaoEncomendaCodigos.Pendente);
        var item = lista.Single(e => e.IdGuardaEncomenda == enc.IdGuardaEncomenda);
        Assert.Equal(2, item.AutorizacoesVigentes.Count);
        Assert.Contains(item.AutorizacoesVigentes,
            a => a.Tipo == AutorizacaoVigenteTipoCodigos.Pontual && a.NomeAutorizado == "Isaac Teste");
        Assert.Contains(item.AutorizacoesVigentes,
            a => a.Tipo == AutorizacaoVigenteTipoCodigos.PassaporteDigital && a.NomeAutorizado == "Bia");

        var authDb = await db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .SingleAsync(a => a.IdAutorizacaoRetirada == authPontual.IdAutorizacaoRetirada);
        Assert.Equal(SituacaoAutorizacaoRetiradaCodigos.Ativa, authDb.Situacao);
    }

    [Fact]
    public async Task Listagem_morador_autorizacao_permanente_por_vinculo_e_revogada_ausente()
    {
        await using var db = await CriarBaseComPessoaAutorizadaAsync();
        var svc = CriarEncomendaService(db);
        var e1 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);
        var e2 = await svc.ReceberAsync(new ReceberEncomendaRequest { IdUnidade = 10, IdVinculoDestinatario = 100 }, 50);

        var auth = await svc.CriarAutorizacaoAsync(new CriarAutorizacaoRetiradaRequest
        {
            TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Permanente,
            IdVinculoConcedente = 100,
            IdPessoaTerceiro = 60,
        }, 30, viaPortaria: false);

        var lista = await svc.ListarEncomendasMoradorAsync(30, SituacaoEncomendaCodigos.Pendente);
        Assert.All(lista, i =>
        {
            Assert.Single(i.AutorizacoesVigentes);
            Assert.Equal(AutorizacaoVigenteTipoCodigos.Permanente, i.AutorizacoesVigentes[0].Tipo);
            Assert.Equal("João Autorizado", i.AutorizacoesVigentes[0].NomeAutorizado);
        });

        await svc.RevogarAutorizacaoAsync(auth.IdAutorizacaoRetirada!.Value, 30);

        lista = await svc.ListarEncomendasMoradorAsync(30, SituacaoEncomendaCodigos.Pendente);
        Assert.Empty(lista.Single(i => i.IdGuardaEncomenda == e1.IdGuardaEncomenda).AutorizacoesVigentes);
        Assert.Empty(lista.Single(i => i.IdGuardaEncomenda == e2.IdGuardaEncomenda).AutorizacoesVigentes);
    }

    private static EncomendaPassaporteService CriarPassaporteService(AppDbContext db, EncomendaService encomenda)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "unit-test-passaporte-key-min-32-chars!!"
            })
            .Build();
        return new EncomendaPassaporteService(db, new TenantFixo(1), encomenda, new PassaporteCredencialProtector(config));
    }

    private sealed class EncomendaNotificacaoNula : IEncomendaNotificacaoService
    {
        public Task NotificarRecebidaAsync(ulong idGuardaEncomenda, CancellationToken ct = default) => Task.CompletedTask;
        public Task NotificarRetiradaAsync(ulong idGuardaEncomenda, CancellationToken ct = default) => Task.CompletedTask;
        public void RegistrarPendenteEnfileiramento(
            ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao) { }
        public Task<int> ReprocessarEnfileiramentosPendentesAsync(int maxItens = 20, CancellationToken ct = default) =>
            Task.FromResult(0);
    }

    private sealed class EncomendaNotificacaoPushNula : IEncomendaNotificacaoPushService
    {
        public void RegistrarPendenteEnvio(
            ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao) { }
        public Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default) =>
            Task.FromResult(0);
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

    private static async Task<AppDbContext> CriarBaseAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options, new TenantFixo(1));
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "A" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, Numero = 101 });
        db.Pessoa.Add(new Pessoa { IdPessoa = 20, Nome = "Porteiro", CPFCNPJ = "39053344705" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 30, Nome = "Morador", CPFCNPJ = "52998224725" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Outro Porteiro", CPFCNPJ = "11144477735" });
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
        return db;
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