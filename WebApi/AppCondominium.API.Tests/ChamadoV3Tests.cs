using AppCondominium.Application.Chamados;
using AppCondominium.Application.DTOs;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Background;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Chamado;
using AppCondominium.Infrastructure.Services.Email;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using SkiaSharp;
using Xunit;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;
using S = AppCondominium.Domain.Chamados.ChamadoSituacaoCodigos;
using V = AppCondominium.Domain.Chamados.ChamadoVisibilidadeCodigos;

namespace AppCondominium.API.Tests;

public sealed class ChamadoV3Tests
{
    [Fact]
    public async Task Upload_com_falha_nao_publica_e_retry_reutiliza_historico()
    {
        await using var f = await Fixture.CriarAsync();
        f.Objetos.FalharPut = true;
        using var entradaFalha = Imagem();
        await Assert.ThrowsAsync<IOException>(() => f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10,
            [Entrada(entradaFalha)], "mesma-chave"));
        var rascunho = await f.Db.ChamadoHistorico.AsNoTracking().SingleAsync();
        Assert.False(rascunho.Publicado);
        Assert.Empty(f.Objetos.Objetos);
        Assert.Empty(await f.Db.ChamadoNotificacaoEntrega.ToListAsync());
        Assert.Empty((await f.Chamados.ListarMeusMoradorAsync(10, 1, 20)).Items);
        Assert.Null(await f.Chamados.ObterAsync(rascunho.IdChamado!.Value, 90, true));

        f.Objetos.FalharPut = false;
        using var entradaSucesso = Imagem();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [Entrada(entradaSucesso)], "mesma-chave");
        var retry = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [], "mesma-chave");
        Assert.Equal(rascunho.IdChamadoHistorico, aberto.IdChamadoHistorico);
        Assert.Equal(aberto.IdChamado, retry.IdChamado);
        Assert.Equal($"CHAM-{aberto.IdChamado}", aberto.Protocolo);
        Assert.Single(await f.Db.ChamadoHistorico.ToListAsync());
        Assert.Equal(2, await f.Db.ChamadoNotificacaoEntrega.CountAsync());
        Assert.False(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e => e.IdPessoa == 10 && e.CodigoTipo == "CHAMADO_NOVO"));

        var dto = await f.Chamados.ObterAsync(aberto.IdChamado, 10, false);
        var anexo = Assert.Single(Assert.Single(dto!.Historico).Anexos);
        Assert.Null(await f.Chamados.LerAnexoComTipoAsync(anexo.IdChamadoAnexo, 20, false));
        var conteudo = await f.Chamados.LerAnexoComTipoAsync(anexo.IdChamadoAnexo, 10, false);
        Assert.Equal("image/webp", conteudo?.ContentType);
        await using var stream = conteudo!.Value.Stream;
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            f.Chamados.AnexarImagensAoHistoricoAsync(aberto.IdChamadoHistorico, 10, false, []));
    }

    [Fact]
    public async Task Privacidade_e_reabertura_respeitam_situacao_vinculo_e_tenant()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.PublicoBloco), 10);
        var id = aberto.IdChamado;
        var publico = await f.Chamados.ObterAsync(id, 20, false);
        Assert.NotNull(publico);
        Assert.Null(publico.Autor);
        Assert.Null(publico.IdUnidade);
        Assert.Equal("Morador do condomínio", Assert.Single(publico.Historico).AtorExibicao);
        Assert.Null(await f.Chamados.ObterAsync(id, 30, false));
        f.Tenant.SetCondominio(2);
        Assert.Null(await f.Chamados.ObterAsync(id, 90, true));
        f.Tenant.SetCondominio(1);

        await f.Chamados.SeguirAsync(id, 20, 200);
        await f.Chamados.ConfirmarRecebimentoAsync(id, 90, null);
        await Assert.ThrowsAsync<InvalidOperationException>(() => f.Chamados.CancelarMoradorAsync(id, 10, 100));
        await f.Entregas.ReprocessarPendentesAsync();
        var email = await f.Db.EmailQueues.SingleAsync(q => q.Destinatario == "seguidor@example.com");
        var validador = new ChamadoEmailEnvioPreValidador(f.Db, f.Tenant, f.Acesso, f.Preferencias);
        Assert.Equal(EmailEnvioPreValidacaoAcao.Permitir, (await validador.ValidarAsync(email, default)).Acao);
        await f.Chamados.AlterarVisibilidadeAsync(id, V.Privado, 90, null);
        Assert.Equal(EmailEnvioPreValidacaoAcao.Cancelar, (await validador.ValidarAsync(email, default)).Acao);
        Assert.Equal(EmailEnvioPreValidacaoAcao.Permitir,
            (await validador.ValidarAsync(new EmailQueue { ChaveIdempotencia = "ENC|42" }, default)).Acao);
        var observador = new ValidadorObservador();
        var smtp = new SmtpNaoChamado();
        var fila = new EmailService(f.Db, smtp, smtp, new ConfigurationBuilder().Build(), new EmailQueuePump(),
            NullLogger<EmailService>.Instance, [validador, observador]);
        Assert.Equal(0, await fila.ProcessarFilaPorIdsAsync([email.Id]));
        Assert.Equal(1, observador.Chamadas);
        var cancelado = await f.Db.EmailQueues.SingleAsync(q => q.Id == email.Id);
        Assert.Equal(EmailQueueStatus.Cancelado, cancelado.Status);
        Assert.Equal(0, cancelado.Tentativas);
        Assert.Equal(E.Ignorado, (await f.Db.ChamadoNotificacaoEntrega.SingleAsync(e => e.IdEmailQueue == email.Id)).Situacao);
        Assert.Null(await f.Chamados.ObterAsync(id, 20, false));
        Assert.False(await f.Db.ChamadoSeguidor.AnyAsync(s => s.IdPessoa == 20));

        await f.Chamados.PublicarAtualizacaoAdminAsync(id, "Providência", 90, null);
        await f.Chamados.ComplementoAutorAsync(id, "Complemento", 10, 100);
        await f.Chamados.FinalizarAsync(id, "Resolvido", 90, null);
        var solicitacao1 = await f.Chamados.SolicitarReaberturaAsync(id, "Voltou", 10, 100);
        Assert.Equal(S.Finalizado, (await f.Chamados.ObterAsync(id, 10, false))!.Situacao);
        await Assert.ThrowsAsync<InvalidOperationException>(() => f.Chamados.SolicitarReaberturaAsync(id, "Duplicada", 10, 100));
        await f.Chamados.RejeitarReaberturaAsync(solicitacao1, "Não houve recorrência", 90);
        var solicitacao2 = await f.Chamados.SolicitarReaberturaAsync(id, "Nova recorrência", 10, 100);
        await Assert.ThrowsAsync<InvalidOperationException>(() => f.Chamados.AprovarReaberturaAsync(solicitacao1, 90));
        await f.Chamados.AprovarReaberturaAsync(solicitacao2, 90);
        var admin = await f.Chamados.ObterAsync(id, 90, true);
        Assert.Equal(S.EmAtendimento, admin!.Situacao);
        Assert.False(admin.ReaberturaPendente);
        Assert.Equal(10u, admin.Autor!.IdPessoa);
    }

    [Fact]
    public async Task Vinculo_perdido_durante_upload_impede_publicacao()
    {
        await using var f = await Fixture.CriarAsync();
        f.Objetos.DepoisDoPut = async () =>
        {
            var vinculo = await f.Db.PessoaVinculo.SingleAsync(v => v.IdVinculo == 100);
            vinculo.DataFim = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1));
            await f.Db.SaveChangesAsync();
        };
        using var entrada = Imagem();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [Entrada(entrada)], "vinculo-perdido"));
        Assert.False((await f.Db.ChamadoHistorico.SingleAsync()).Publicado);
        Assert.Empty(await f.Db.ChamadoHistoricoArquivo.ToListAsync());
        Assert.Empty(await f.Db.ChamadoNotificacaoEntrega.ToListAsync());
    }

    [Fact]
    public async Task Limpeza_remove_rascunho_expirado_e_preserva_imagem_publicada()
    {
        await using var f = await Fixture.CriarAsync();
        using var entrada = Imagem();
        var publicado = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [Entrada(entrada)], "publicado");
        f.Objetos.FalharPut = true;
        using var falha = Imagem();
        await Assert.ThrowsAsync<IOException>(() =>
            f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [Entrada(falha)], "rascunho"));
        f.Objetos.FalharPut = false;
        var h = await f.Db.ChamadoHistorico.SingleAsync(x => !x.Publicado);
        h.DataHora = DateTime.UtcNow.AddHours(-25);
        await f.Db.SaveChangesAsync();
        var chaveOrfa = f.Chaves.ChamadoHistoricoArquivo(1, h.IdChamado!.Value, h.IdChamadoHistorico!.Value, Guid.NewGuid().ToString("N"));
        await f.Objetos.PutAsync(chaveOrfa + ".webp", Stream.Null, "image/webp");

        var limpeza = new ChamadoPublicacaoLimpezaService(f.Db, f.Tenant, f.Objetos,
            new ArquivoStorage(f.Objetos), f.Chaves, NullLogger<ChamadoPublicacaoLimpezaService>.Instance);
        Assert.Equal(1, await limpeza.LimparAsync());
        Assert.Single(f.Objetos.Objetos);
        Assert.Equal(publicado.IdChamadoHistorico, (await f.Db.ChamadoHistorico.SingleAsync()).IdChamadoHistorico);
        Assert.Single(await f.Db.Chamado.ToListAsync());
    }

    [Fact]
    public async Task Admin_abre_em_nome_do_morador_solicitante_no_chamado_ator_no_historico()
    {
        await using var f = await Fixture.CriarAsync();
        var req = new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 100,
            IdCategoriaChamado = 1,
            Assunto = "Pela portaria",
            Descricao = "Solicitação registrada pela administração",
            LocalProblema = "Hall",
            Visibilidade = V.Privado
        };
        var aberto = await f.Chamados.AbrirAdminAsync(req, 90);
        var chamado = await f.Db.Chamado.SingleAsync(c => c.IdChamado == aberto.IdChamado);
        Assert.True(chamado.AbertoPelaAdministracao);
        Assert.Equal(10u, chamado.IdPessoaAutor);
        Assert.Equal(100u, chamado.IdVinculoAutor);
        var hist = await f.Db.ChamadoHistorico.SingleAsync(h => h.TipoHistorico == ChamadoHistoricoTipos.Abertura);
        Assert.Equal(90u, hist.IdPessoaAtor);
        var detalheMorador = await f.Chamados.ObterAsync(aberto.IdChamado, 10, false);
        Assert.Equal(10u, detalheMorador!.Autor!.IdPessoa);
        Assert.Equal("Autor", detalheMorador.Autor!.Nome); // fixture nome
    }

    [Fact]
    public async Task Listagem_admin_filtra_por_solicitante_e_expoe_nome_do_autor()
    {
        await using var f = await Fixture.CriarAsync();
        var doMorador = await f.Chamados.AbrirAdminAsync(new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 100,
            IdCategoriaChamado = 1,
            Assunto = "Para o morador",
            Descricao = "D",
            LocalProblema = "",
            Visibilidade = V.Privado
        }, 90);
        var doAdmin = await f.Chamados.AbrirAdminAsync(new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 900,
            IdCategoriaChamado = 1,
            Assunto = "Pela administração",
            Descricao = "D",
            LocalProblema = "",
            Visibilidade = V.Privado
        }, 90);

        var filtrada = await f.Chamados.ListarAdminAsync(new ChamadoFiltroAdminDto
        {
            Page = 1,
            PageSize = 20,
            IdPessoaAutor = 10
        });
        Assert.Contains(filtrada.Items, i => i.IdChamado == doMorador.IdChamado);
        Assert.DoesNotContain(filtrada.Items, i => i.IdChamado == doAdmin.IdChamado);
        var item = Assert.Single(filtrada.Items, i => i.IdChamado == doMorador.IdChamado);
        Assert.Equal("Autor", item.SolicitanteNome);

        var moradorLista = await f.Chamados.ListarMeusMoradorAsync(10, 1, 20);
        Assert.All(moradorLista.Items, i => Assert.Null(i.SolicitanteNome));
    }

    [Fact]
    public async Task Filtro_solicitantes_lista_pessoas_com_vinculo_ativo_por_nome()
    {
        await using var f = await Fixture.CriarAsync();
        var lista = await f.Chamados.ListarSolicitantesParaFiltroAsync(1, 100, "Autor");
        Assert.Contains(lista.Items, i => i.IdPessoa == 10 && i.Nome == "Autor");
        Assert.Equal(lista.Items.Select(i => i.IdPessoa).Distinct().Count(), lista.Items.Count);
    }

    [Fact]
    public async Task Solicitantes_elegiveis_incluem_morador_excluem_fornecedor_sem_papel_morador()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Fornecedor PF" });
        f.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 501, IdPessoa = 50, IdCondominio = 1, CodigoPapelVinculo = PapelVinculoCodigos.Fornecedor,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await f.Db.SaveChangesAsync();
        var lista = await f.Chamados.ListarSolicitantesElegiveisAsync(1, 100, "Autor");
        Assert.Contains(lista.Items, i => i.IdVinculo == 100);
        Assert.DoesNotContain(lista.Items, i => i.IdVinculo == 501);
        Assert.DoesNotContain(lista.Items, i => i.Nome.Contains("Fornecedor"));
    }

    [Fact]
    public async Task Solicitantes_busca_por_nome_filtra_sem_limite_artificial_de_pagina_inicial()
    {
        await using var f = await Fixture.CriarAsync();
        for (var i = 0; i < 60; i++)
        {
            var id = (uint)(1000 + i);
            f.Db.Pessoa.Add(new Pessoa { IdPessoa = id, Nome = $"Morador Busca {i:D3}" });
            f.Db.PessoaVinculo.Add(new PessoaVinculo
            {
                IdVinculo = id * 10, IdPessoa = id, IdCondominio = 1, IdUnidade = 1,
                CodigoPapelVinculo = PapelVinculoCodigos.Morador, DataInicio = new DateOnly(2024, 1, 1)
            });
        }
        await f.Db.SaveChangesAsync();
        var lista = await f.Chamados.ListarSolicitantesElegiveisAsync(1, 100, "Morador Busca 055");
        Assert.Single(lista.Items);
        Assert.Equal("Morador Busca 055", lista.Items[0].Nome);
    }

    [Fact]
    public async Task Admin_abre_em_proprio_nome_como_solicitante()
    {
        await using var f = await Fixture.CriarAsync();
        var req = new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 900,
            IdCategoriaChamado = 1,
            Assunto = "Pela administração",
            Descricao = "Registro interno",
            LocalProblema = "Sala",
            Visibilidade = V.Privado
        };
        var aberto = await f.Chamados.AbrirAdminAsync(req, 90);
        var chamado = await f.Db.Chamado.SingleAsync(c => c.IdChamado == aberto.IdChamado);
        Assert.Equal(90u, chamado.IdPessoaAutor);
        Assert.Equal(900u, chamado.IdVinculoAutor);
        var hist = await f.Db.ChamadoHistorico.SingleAsync(h =>
            h.IdChamado == aberto.IdChamado && h.TipoHistorico == ChamadoHistoricoTipos.Abertura);
        Assert.Equal(chamado.IdPessoaAutor, hist.IdPessoaAtor);
    }

    [Fact]
    public async Task Abrir_admin_com_local_vazio_grava_campo_opcional()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirAdminAsync(new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 100,
            IdCategoriaChamado = 1,
            Assunto = "Sem local",
            Descricao = "Teste",
            LocalProblema = " ",
            Visibilidade = V.Privado
        }, 90);
        var chamado = await f.Db.Chamado.SingleAsync(c => c.IdChamado == aberto.IdChamado);
        Assert.Equal(string.Empty, chamado.LocalProblema);
    }

    [Fact]
    public async Task AbrirAdmin_rejeita_vinculo_fornecedor_inelegivel()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.Pessoa.Add(new Pessoa { IdPessoa = 51, Nome = "Fornecedor Inelegível" });
        f.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 510, IdPessoa = 51, IdCondominio = 1, CodigoPapelVinculo = PapelVinculoCodigos.Fornecedor,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await f.Db.SaveChangesAsync();
        var req = new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 510,
            IdCategoriaChamado = 1,
            Assunto = "X",
            Descricao = "Y",
            LocalProblema = "Z",
            Visibilidade = V.Privado
        };
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => f.Chamados.AbrirAdminAsync(req, 90));
    }

    [Fact]
    public async Task Solicitantes_elegiveis_paginam_antes_de_hidratar_detalhes()
    {
        await using var f = await Fixture.CriarAsync();
        for (var i = 0; i < 5; i++)
        {
            var id = (uint)(2000 + i);
            f.Db.Pessoa.Add(new Pessoa { IdPessoa = id, Nome = $"Pag Solic {i}" });
            f.Db.PessoaVinculo.Add(new PessoaVinculo
            {
                IdVinculo = id * 10, IdPessoa = id, IdCondominio = 1, IdUnidade = 1,
                CodigoPapelVinculo = PapelVinculoCodigos.Morador, DataInicio = new DateOnly(2024, 1, 1)
            });
        }
        await f.Db.SaveChangesAsync();
        var p1 = await f.Chamados.ListarSolicitantesElegiveisAsync(1, 2, "Pag Solic");
        var p2 = await f.Chamados.ListarSolicitantesElegiveisAsync(2, 2, "Pag Solic");
        Assert.Equal(5, p1.TotalCount);
        Assert.Equal(2, p1.Items.Count);
        Assert.Equal(2, p2.Items.Count);
        Assert.Empty(p1.Items.IntersectBy(p2.Items.Select(i => i.IdVinculo), i => i.IdVinculo));
    }

    [Fact]
    public async Task Solicitantes_lista_dois_vinculos_elegiveis_para_mesma_pessoa()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdVinculo = 101, IdPessoa = 10, IdCondominio = 1, IdUnidade = 2,
            CodigoPapelVinculo = PapelVinculoCodigos.Proprietario, DataInicio = new DateOnly(2024, 1, 1)
        });
        await f.Db.SaveChangesAsync();
        var lista = await f.Chamados.ListarSolicitantesElegiveisAsync(1, 100, "Autor");
        Assert.Equal(2, lista.Items.Count(i => i.IdPessoa == 10));
        Assert.Contains(lista.Items, i => i.IdVinculo == 100);
        Assert.Contains(lista.Items, i => i.IdVinculo == 101);
    }

    [Fact]
    public async Task AbrirAdmin_rejeita_vinculo_de_outro_tenant()
    {
        await using var f = await Fixture.CriarAsync();
        f.Tenant.SetCondominio(2);
        var req = new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 100,
            IdCategoriaChamado = 1,
            Assunto = "X",
            Descricao = "Y",
            LocalProblema = "Z",
            Visibilidade = V.Privado
        };
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => f.Chamados.AbrirAdminAsync(req, 90));
    }

    [Fact]
    public async Task Abrir_morador_com_local_vazio_grava_campo_opcional()
    {
        await using var f = await Fixture.CriarAsync();
        var req = Abertura(V.Privado);
        req.LocalProblema = "  ";
        var aberto = await f.Chamados.AbrirMoradorAsync(req, 10);
        var chamado = await f.Db.Chamado.SingleAsync(c => c.IdChamado == aberto.IdChamado);
        Assert.Equal(string.Empty, chamado.LocalProblema);
    }

    [Fact]
    public async Task Abertura_morador_nao_notifica_proprio_solicitante_em_CHAMADO_NOVO()
    {
        await using var f = await Fixture.CriarAsync();
        await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Entregas.ReprocessarPendentesAsync();
        Assert.False(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.CodigoTipo == "CHAMADO_NOVO" && e.IdPessoa == 10));
    }

    [Fact]
    public async Task Reprocessar_entrega_pendente_com_tenant_http_limpo_como_no_worker()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 10, Email = "isaac.morador@example.com" });
        await f.Db.SaveChangesAsync();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Chamados.ConfirmarRecebimentoAsync(aberto.IdChamado, 90, null);
        await f.Chamados.PublicarAtualizacaoAdminAsync(aberto.IdChamado, "Em análise", 90, null);
        Assert.True(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.IdPessoa == 10 && e.Situacao == E.Pendente && e.Tentativas == 0));

        f.Tenant.Clear();
        var processados = await f.Entregas.ReprocessarPendentesAsync();
        Assert.True(processados > 0);

        f.Tenant.SetCondominio(1);
        Assert.Contains(f.Db.EmailQueues.ToList(), q =>
            q.Destinatario == "isaac.morador@example.com"
            && q.ChaveIdempotencia != null && q.ChaveIdempotencia.StartsWith("CHAM|")
            && q.CorpoHtml
            && q.Corpo.Contains("<!DOCTYPE html>", StringComparison.OrdinalIgnoreCase));
        var emailEntrega = await f.Db.ChamadoNotificacaoEntrega.SingleAsync(e =>
            e.IdPessoa == 10
            && e.Canal == ChamadoNotificacaoCanal.Email
            && e.CodigoTipo == "CHAMADO_ATUALIZACAO_ADMIN");
        Assert.Equal(E.Enfileirado, emailEntrega.Situacao);
        Assert.True(emailEntrega.Tentativas > 0);
        Assert.NotNull(emailEntrega.IdEmailQueue);
    }

    [Fact]
    public async Task Morador_autor_recebe_email_e_push_apos_atualizacao_admin()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 10, Email = "isaac.morador@example.com" });
        f.Db.PessoaDispositivoPush.Add(new()
        {
            IdPessoa = 10,
            InstalacaoId = Guid.NewGuid().ToString(),
            FcmToken = "token-isaac",
            Plataforma = PessoaDispositivoPushPlataforma.Android,
        });
        await f.Db.SaveChangesAsync();

        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Chamados.ConfirmarRecebimentoAsync(aberto.IdChamado, 90, null);
        await f.Chamados.PublicarAtualizacaoAdminAsync(aberto.IdChamado, "Em análise", 90, null);
        await f.Entregas.ReprocessarPendentesAsync();

        Assert.True(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.IdChamado == aberto.IdChamado
            && e.IdPessoa == 10
            && e.CodigoTipo == "CHAMADO_ATUALIZACAO_ADMIN"
            && e.Canal == ChamadoNotificacaoCanal.Email));
        Assert.Contains(f.Db.EmailQueues.ToList(), q =>
            q.Destinatario == "isaac.morador@example.com"
            && q.ChaveIdempotencia != null && q.ChaveIdempotencia.StartsWith("CHAM|")
            && q.CorpoHtml
            && q.Corpo.Contains("<!DOCTYPE html>", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(f.Fcm.Tokens, t => t == "token-isaac");
        var push = await f.Db.ChamadoNotificacaoEntrega.SingleAsync(e =>
            e.IdPessoa == 10 && e.CodigoTipo == "CHAMADO_ATUALIZACAO_ADMIN" && e.Canal == ChamadoNotificacaoCanal.Push);
        Assert.Equal(E.Concluido, push.Situacao);
    }

    [Fact]
    public async Task Abertura_admin_notifica_solicitante_morador_em_CHAMADO_NOVO()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirAdminAsync(new AbrirChamadoAdminRequest
        {
            IdVinculoAutor = 100,
            IdCategoriaChamado = 1,
            Assunto = "Para morador",
            Descricao = "Notificação",
            LocalProblema = "—",
            Visibilidade = V.Privado
        }, 90);
        await f.Entregas.ReprocessarPendentesAsync();
        Assert.True(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.IdChamado == aberto.IdChamado && e.CodigoTipo == "CHAMADO_NOVO" && e.IdPessoa == 10));
    }

    [Fact]
    public async Task Destinatarios_configuracao_vazia_nao_regride_fallback_para_todos()
    {
        await using var f = await Fixture.CriarAsync();
        await f.Chamados.SalvarDestinatariosNotificacaoAsync(new ChamadoNotificacaoDestinatariosDto
        {
            IdPerfis = [],
            IdPessoas = []
        });
        await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Entregas.ReprocessarPendentesAsync();
        Assert.False(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.CodigoTipo == "CHAMADO_NOVO" && e.IdPessoa == 90));
    }

    [Fact]
    public async Task Obter_destinatarios_grava_e_devolve_nomes_no_get()
    {
        await using var f = await Fixture.CriarAsync();
        await f.Chamados.SalvarDestinatariosNotificacaoAsync(new ChamadoNotificacaoDestinatariosDto
        {
            IdPerfis = [],
            IdPessoas = [10]
        });
        var dto = await f.Chamados.ObterDestinatariosNotificacaoAsync();
        Assert.Single(dto.IdPessoas);
        Assert.Single(dto.Pessoas);
        Assert.Equal(10u, dto.Pessoas[0].IdPessoa);
        Assert.Equal("Autor", dto.Pessoas[0].Nome);
        Assert.False(string.IsNullOrWhiteSpace(dto.Pessoas[0].LinhaSecundaria));
    }

    [Fact]
    public async Task Abertura_mesma_chave_apos_publicado_retorna_mesmo_chamado_sem_duplicar()
    {
        await using var f = await Fixture.CriarAsync();
        const string chave = "resp-perdida-morador";
        var primeiro = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [], chave);
        var recuperado = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [], chave);
        Assert.Equal(primeiro.IdChamado, recuperado.IdChamado);
        Assert.Equal(primeiro.IdChamadoHistorico, recuperado.IdChamadoHistorico);
        Assert.Equal($"CHAM-{primeiro.IdChamado}", recuperado.Protocolo);
        Assert.Single(await f.Db.Chamado.ToListAsync());
        Assert.True(await f.Db.ChamadoHistorico.AnyAsync(h => h.Publicado && h.ChavePublicacao == chave));
    }

    [Fact]
    public async Task Abertura_com_imagem_mesma_chave_apos_publicado_reutiliza_chamado()
    {
        await using var f = await Fixture.CriarAsync();
        const string chave = "resp-perdida-img";
        using var img = Imagem();
        var primeiro = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [Entrada(img)], chave);
        var recuperado = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10, [], chave);
        Assert.Equal(primeiro.IdChamado, recuperado.IdChamado);
        Assert.Single(await f.Db.Chamado.ToListAsync());
        Assert.Single(await f.Db.ChamadoHistorico.Where(h => h.Publicado).ToListAsync());
    }

    [Fact]
    public async Task Destinatarios_sem_perfil_administrador_exclui_vinculo_admin()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.PerfilAcesso.Add(new() { IdPerfil = 2, Descricao = "Síndico" });
        f.Db.PermissionKey.Add(new PermissionKey
        {
            IdPermissionKey = 50,
            Chave = "CHAMADO",
            Nome = "Chamados",
            Modulo = "Operacional"
        });
        f.Db.PerfilPermissao.Add(new PerfilPermissao
        {
            IdPerfil = 2,
            IdPermissionKey = 50,
            Visualizar = true
        });
        f.Db.Pessoa.Add(new() { IdPessoa = 91, Nome = "Sindico" });
        f.Db.PessoaVinculo.Add(new()
        {
            IdVinculo = 910,
            IdPessoa = 91,
            IdCondominio = 1,
            IdPerfil = 2,
            CodigoPapelVinculo = PapelVinculoCodigos.Funcionario,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await f.Db.SaveChangesAsync();
        await f.Chamados.SalvarDestinatariosNotificacaoAsync(new ChamadoNotificacaoDestinatariosDto
        {
            IdPerfis = [2],
            IdPessoas = []
        });
        await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Entregas.ReprocessarPendentesAsync();
        Assert.False(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.CodigoTipo == "CHAMADO_NOVO" && e.IdPessoa == 90));
        Assert.True(await f.Db.ChamadoNotificacaoEntrega.AnyAsync(e =>
            e.CodigoTipo == "CHAMADO_NOVO" && e.IdPessoa == 91));
    }

    [Fact]
    public async Task Publico_condominio_e_privado_respeitam_bloco_e_morador()
    {
        await using var f = await Fixture.CriarAsync();
        var condo = await f.Chamados.AbrirMoradorAsync(Abertura(V.PublicoCondominio), 10);
        var privado = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        Assert.NotNull(await f.Chamados.ObterAsync(condo.IdChamado, 30, false));
        Assert.Null(await f.Chamados.ObterAsync(privado.IdChamado, 20, false));
        Assert.Null(await f.Chamados.ObterAsync(privado.IdChamado, 30, false));

        var listaPublicos = await f.Chamados.ListarPublicosMoradorAsync(30, 300, 1, 20);
        Assert.Contains(listaPublicos.Items, i => i.IdChamado == condo.IdChamado);
        Assert.DoesNotContain(listaPublicos.Items, i => i.IdChamado == privado.IdChamado);
    }

    [Fact]
    public async Task Finalizar_e_reabertura_com_imagem_publicam_anexos_e_segunda_finalizacao_falha()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        var id = aberto.IdChamado;
        await f.Chamados.ConfirmarRecebimentoAsync(id, 90, null);
        await f.Chamados.PublicarAtualizacaoAdminAsync(id, "Em atendimento", 90, null);
        using var imgFinal = Imagem();
        await f.Chamados.FinalizarAsync(id, "Concluído", 90, null, [Entrada(imgFinal)], "fin-img");
        var detalhe = await f.Chamados.ObterAsync(id, 10, false);
        var histFinal = detalhe!.Historico.Single(h => h.TipoHistorico == "FINALIZACAO");
        Assert.Single(histFinal.Anexos);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            f.Chamados.FinalizarAsync(id, "Duplicado", 90, null));
        using var imgReab = Imagem();
        await f.Chamados.SolicitarReaberturaAsync(id, "Voltou", 10, 100, [Entrada(imgReab)], "reab-img");
        var histReab = (await f.Chamados.ObterAsync(id, 10, false))!.Historico
            .Single(h => h.TipoHistorico == "REABERTURA_SOLICITADA");
        Assert.Single(histReab.Anexos);
    }

    [Fact]
    public async Task Idempotencia_reutiliza_publicacao_em_complemento_com_mesma_chave()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Chamados.ConfirmarRecebimentoAsync(aberto.IdChamado, 90, null);
        await f.Chamados.PublicarAtualizacaoAdminAsync(aberto.IdChamado, "Em atendimento", 90, null);
        using var img = Imagem();
        var a = await f.Chamados.ComplementoAutorAsync(aberto.IdChamado, "Foto", 10, 100, [Entrada(img)], "cmp-1");
        var b = await f.Chamados.ComplementoAutorAsync(aberto.IdChamado, "Foto", 10, 100, [], "cmp-1");
        Assert.Equal(a.IdChamadoHistorico, b.IdChamadoHistorico);
        Assert.Equal(1, await f.Db.ChamadoHistorico.CountAsync(h =>
            h.Publicado && h.TipoHistorico == "COMPLEMENTO_AUTOR" && h.ChavePublicacao == "cmp-1"));
    }

    [Fact]
    public async Task Email_com_falha_smtp_revalida_acesso_antes_da_retentativa()
    {
        await using var f = await Fixture.CriarAsync();
        var aberto = await f.Chamados.AbrirMoradorAsync(Abertura(V.PublicoBloco), 10);
        await f.Chamados.SeguirAsync(aberto.IdChamado, 20, 200);
        await f.Chamados.ConfirmarRecebimentoAsync(aberto.IdChamado, 90, null);
        await f.Entregas.ReprocessarPendentesAsync();
        var email = await f.Db.EmailQueues.SingleAsync(q =>
            q.Destinatario == "seguidor@example.com" && q.ChaveIdempotencia != null && q.ChaveIdempotencia.StartsWith("CHAM|"));
        email.Status = EmailQueueStatus.Erro;
        email.Tentativas = 1;
        email.UltimaTentativa = DateTime.UtcNow.AddMinutes(-5);
        email.MensagemErro = "Falha SMTP simulada";
        await f.Db.SaveChangesAsync();
        var validador = new ChamadoEmailEnvioPreValidador(f.Db, f.Tenant, f.Acesso, f.Preferencias);
        var fila = new EmailService(f.Db, new SmtpSimuladoFalha(), new SmtpSimuladoFalha(),
            new ConfigurationBuilder().Build(), new EmailQueuePump(), NullLogger<EmailService>.Instance, [validador]);
        await f.Chamados.AlterarVisibilidadeAsync(aberto.IdChamado, V.Privado, 90, null);
        email = await f.Db.EmailQueues.SingleAsync(q => q.Id == email.Id);
        Assert.Equal(EmailEnvioPreValidacaoAcao.Cancelar, (await validador.ValidarAsync(email, default)).Acao);
        Assert.Equal(0, await fila.ProcessarFilaPorIdsAsync([email.Id]));
        var cancelado = await f.Db.EmailQueues.AsNoTracking().SingleAsync(q => q.Id == email.Id);
        Assert.Equal(EmailQueueStatus.Cancelado, cancelado.Status);
        Assert.Equal(1, cancelado.Tentativas);
    }

    [Fact]
    public async Task Push_reprocessa_apenas_dispositivo_com_falha_temporaria()
    {
        await using var f = await Fixture.CriarAsync();
        f.Db.PessoaDispositivoPush.AddRange(
            new() { IdPessoa = 90, InstalacaoId = Guid.NewGuid().ToString(), FcmToken = "ok", Plataforma = PessoaDispositivoPushPlataforma.Android },
            new() { IdPessoa = 90, InstalacaoId = Guid.NewGuid().ToString(), FcmToken = "retry", Plataforma = PessoaDispositivoPushPlataforma.Android });
        await f.Db.SaveChangesAsync();

        await f.Chamados.AbrirMoradorAsync(Abertura(V.Privado), 10);
        await f.Entregas.ReprocessarPendentesAsync();
        var e = await f.Db.ChamadoNotificacaoEntrega.SingleAsync(e =>
            e.Canal == ChamadoNotificacaoCanal.Push && e.IdPessoa == 90);
        Assert.Equal(E.Pendente, e.Situacao);
        Assert.Contains("falha_temp", e.EstadoEnvioPush);
        e.ProximaTentativaEm = DateTime.UtcNow.AddSeconds(-1);
        await f.Db.SaveChangesAsync();

        await f.Entregas.ReprocessarPendentesAsync();
        var fim = await f.Db.ChamadoNotificacaoEntrega.SingleAsync(e =>
            e.Canal == ChamadoNotificacaoCanal.Push && e.IdPessoa == 90);
        Assert.Equal(E.Concluido, fim.Situacao);
        Assert.Single(f.Fcm.Tokens.Where(token => token == "ok"));
        Assert.Equal(2, f.Fcm.Tokens.Count(token => token == "retry"));
    }

    private static AbrirChamadoMoradorRequest Abertura(byte visibilidade) => new()
    {
        IdVinculoAutor = 100, IdCategoriaChamado = 1, Assunto = "Interfone",
        Descricao = "Não toca", LocalProblema = "Portão", Visibilidade = visibilidade
    };

    private static MemoryStream Imagem()
    {
        using var bitmap = new SKBitmap(2, 2);
        bitmap.Erase(SKColors.CornflowerBlue);
        using var png = bitmap.Encode(SKEncodedImageFormat.Png, 100);
        return new(png.ToArray());
    }

    private static ArquivoChamadoEntrada Entrada(MemoryStream stream) =>
        new() { Conteudo = stream, Tamanho = stream.Length, ContentType = "image/png" };

    private sealed class Fixture : IAsyncDisposable
    {
        public CondominioContext Tenant { get; } = new();
        public AppDbContext Db { get; }
        public ObjetosFake Objetos { get; } = new();
        public StorageObjectKeyBuilder Chaves { get; } = new(new StorageOptions());
        public ChamadoAcessoService Acesso { get; }
        public ChamadoService Chamados { get; }
        public PreferenciaNotificacaoService Preferencias { get; }
        public ChamadoNotificacaoEntregaService Entregas { get; }
        public FcmFake Fcm { get; } = new();

        private Fixture()
        {
            Tenant.SetCondominio(1);
            Db = new(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options, Tenant);
            var permissions = new PermissionResolver(Db);
            var storage = new ArquivoStorage(Objetos);
            Acesso = new(Db, permissions);
            Preferencias = new(Db);
            Entregas = new(Db, Tenant, Acesso, Preferencias, Fcm, NullLogger<ChamadoNotificacaoEntregaService>.Instance);
            var agendador = new AgendadorNop();
            var publicacao = new ChamadoPublicacaoService(Db, storage, Chaves, new(), Entregas, agendador,
                NullLogger<ChamadoPublicacaoService>.Instance);
            Chamados = new(Db, Acesso, permissions, publicacao, storage);
        }

        public static async Task<Fixture> CriarAsync()
        {
            var f = new Fixture();
            var db = f.Db;
            db.CategoriaChamado.Add(new() { IdCategoriaChamado = 1, IdCondominio = 1, Nome = "Manutenção" });
            db.Bloco.AddRange(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "A" },
                new Bloco { IdBloco = 2, IdCondominio = 1, Descricao = "B" });
            db.Unidade.AddRange(
                new Unidade { IdUnidade = 1, IdCondominio = 1, IdBloco = 1, Numero = 101 },
                new Unidade { IdUnidade = 2, IdCondominio = 1, IdBloco = 1, Numero = 102 },
                new Unidade { IdUnidade = 3, IdCondominio = 1, IdBloco = 2, Numero = 201 });
            db.PerfilAcesso.Add(new() { IdPerfil = 1, Descricao = "Administrador" });
            db.ChamadoNotificacaoDestinatario.Add(new() { IdCondominio = 1, IdPerfil = 1 });
            foreach (var (id, unidade, nome) in new (uint, uint?, string)[] { (10, 1, "Autor"), (20, 2, "Seguidor"),
                         (30, 3, "Outro bloco"), (90, null, "Administrador") })
            {
                db.Pessoa.Add(new() { IdPessoa = id, Nome = nome });
                db.PessoaVinculo.Add(new()
                {
                    IdVinculo = id * 10, IdPessoa = id, IdCondominio = 1, IdUnidade = unidade,
                    CodigoPapelVinculo = id == 90 ? PapelVinculoCodigos.Funcionario : PapelVinculoCodigos.Morador,
                    IdPerfil = id == 90 ? 1u : null, DataInicio = new DateOnly(2024, 1, 1)
                });
            }
            db.Pessoafisica.Add(new() { IdPessoa = 20, Email = "seguidor@example.com" });
            await db.SaveChangesAsync();
            return f;
        }

        public ValueTask DisposeAsync() => Db.DisposeAsync();
    }

    private sealed class FcmFake : IFcmMessagingClient
    {
        public bool Disponivel => true;
        public List<string> Tokens { get; } = [];
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            throw new NotSupportedException();

        public Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default)
        {
            Assert.Null(request.Assunto);
            Assert.StartsWith("CHAM-", request.Protocolo);
            var falha = request.DeviceToken == "retry" && !Tokens.Contains("retry");
            Tokens.Add(request.DeviceToken);
            return Task.FromResult(falha ? new FcmSendResult(false, null, false, "unavailable") : new(true, "id-fcm", false, null));
        }
    }

    private sealed class ValidadorObservador : IEmailEnvioPreValidador
    {
        public int Chamadas { get; private set; }

        public Task<EmailEnvioPreValidacaoResultado> ValidarAsync(EmailQueue item, CancellationToken ct)
        {
            Chamadas++;
            return Task.FromResult(new EmailEnvioPreValidacaoResultado(EmailEnvioPreValidacaoAcao.Permitir, null));
        }
    }

    private sealed class SmtpSimuladoFalha : IConfiguracaoEmailService, IEmailProviderFactory, IEmailProvider
    {
        public string CodigoProvedor => "smtp";
        public IEmailProvider Resolve(string provedorCodigo) => this;
        public Task<(ConfiguracaoEmail? cfg, string? senhaPlain)> ObterAtivaComSenhaAsync(CancellationToken ct = default) =>
            Task.FromResult<(ConfiguracaoEmail?, string?)>((new()
            {
                Ativo = true,
                ServidorSmtp = "smtp.teste.local",
                Provedor = "smtp"
            }, "senha-teste"));
        public Task<ConfiguracaoEmailDto?> ObterAsync(CancellationToken ct = default) => throw new NotSupportedException();
        public Task<ConfiguracaoEmailDto> SalvarAsync(ConfiguracaoEmailUpsertDto dto, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<EmailTesteConexaoResultadoDto> TestarConexaoAsync(CancellationToken ct = default) => throw new NotSupportedException();
        public Task<EmailTesteEnvioResultadoDto> EnviarTesteAsync(EmailTesteEnvioRequestDto dto, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<(bool ok, string mensagem)> TestarConexaoAsync(ConfiguracaoEmail cfg, string senhaPlain, CancellationToken ct = default) =>
            Task.FromResult((true, "ok"));
        public Task<(bool ok, string mensagem, string? exceptionDetail)> EnviarAsync(ConfiguracaoEmail cfg, string senhaPlain, string destinatario,
            string assunto, string corpo, bool html = false, CancellationToken ct = default) =>
            Task.FromResult<(bool, string, string?)>((false, "Falha SMTP simulada", "smtp-sim"));
        public Task<IReadOnlyList<(bool ok, string mensagem, string? exceptionDetail)>> EnviarVariosAsync(
            ConfiguracaoEmail cfg, string senhaPlain,
            IReadOnlyList<(string Destinatario, string Assunto, string Corpo, bool Html)> mensagens,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<(bool, string, string?)>>(
                mensagens.Select(_ => (false, "Falha SMTP simulada", (string?)"smtp-sim")).ToArray());
    }

    private sealed class SmtpNaoChamado : IConfiguracaoEmailService, IEmailProviderFactory
    {
        public IEmailProvider Resolve(string provedorCodigo) => throw new InvalidOperationException("SMTP não deve ser chamado.");
        public Task<(ConfiguracaoEmail? cfg, string? senhaPlain)> ObterAtivaComSenhaAsync(CancellationToken ct = default) =>
            Task.FromResult<(ConfiguracaoEmail?, string?)>((new() { Ativo = true, ServidorSmtp = "smtp.example.com" }, "teste"));
        public Task<ConfiguracaoEmailDto?> ObterAsync(CancellationToken ct = default) => throw new NotSupportedException();
        public Task<ConfiguracaoEmailDto> SalvarAsync(ConfiguracaoEmailUpsertDto dto, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<EmailTesteConexaoResultadoDto> TestarConexaoAsync(CancellationToken ct = default) => throw new NotSupportedException();
        public Task<EmailTesteEnvioResultadoDto> EnviarTesteAsync(EmailTesteEnvioRequestDto dto, CancellationToken ct = default) => throw new NotSupportedException();
    }

    private sealed class ObjetosFake : IObjectStorage
    {
        public Dictionary<string, (byte[] Bytes, string Tipo)> Objetos { get; } = [];
        public bool FalharPut { get; set; }
        public Func<Task>? DepoisDoPut { get; set; }

        public async Task PutAsync(string key, Stream content, string contentType, CancellationToken ct = default)
        {
            using var ms = new MemoryStream();
            await content.CopyToAsync(ms, ct);
            Objetos[key] = (ms.ToArray(), contentType);
            if (FalharPut) throw new IOException("Falha após upload");
            if (DepoisDoPut is { } depois) await depois();
        }

        public Task<ObjetoArmazenado?> OpenAsync(string key, CancellationToken ct = default) =>
            Task.FromResult(Objetos.TryGetValue(key, out var o) ? new ObjetoArmazenado(new MemoryStream(o.Bytes), o.Tipo) : null);

        public Task DeleteAsync(string key, CancellationToken ct = default)
        {
            Objetos.Remove(key);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<string>> ListKeysAsync(string prefix, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<string>>(Objetos.Keys.Where(k => k.StartsWith(prefix, StringComparison.Ordinal)).ToArray());
    }

    private sealed class AgendadorNop : IChamadoNotificacaoProcessamentoAgendador
    {
        public void AgendarReprocessamento() { }
    }
}
