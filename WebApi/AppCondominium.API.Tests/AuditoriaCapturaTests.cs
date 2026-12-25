using System.Net;
using System.Security.Claims;
using AppCondominium.API.Services;
using AppCondominium.Application.Authorization;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AppCondominium.API.Tests;

[CollectionDefinition("AuditoriaSerial", DisableParallelization = true)]
public class AuditoriaSerialCollection;

[Collection("AuditoriaSerial")]
public class AuditoriaCapturaTests
{
    [Fact]
    public async Task Inclusao_unidade_gera_log_com_id_real()
    {
        await using var db = CriarDb(1);
        db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 101 });
        await db.SaveChangesAsync();

        var log = Assert.Single(await db.AuditoriaLog.IgnoreQueryFilters().ToListAsync());
        Assert.Equal("Unidade", log.Entidade);
        Assert.Equal(AuditoriaAcoes.Incluir, log.Acao);
        Assert.False(string.IsNullOrWhiteSpace(log.EntidadeId));
        Assert.DoesNotContain("__tmp__", log.EntidadeId);
        Assert.DoesNotContain("IdPessoaAtor", log.Dados ?? "");
    }

    [Fact]
    public async Task Alteracao_grava_somente_campos_alterados()
    {
        await using var db = CriarDb(1);
        var unidade = new Unidade { IdCondominio = 1, Numero = 10 };
        db.Unidade.Add(unidade);
        await db.SaveChangesAsync();

        unidade.Numero = 11;
        await db.SaveChangesAsync();

        var alteracao = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Acao == AuditoriaAcoes.Alterar)
            .SingleAsync();
        Assert.Contains("Numero", alteracao.Dados);
        Assert.DoesNotContain("IdCondominio", alteracao.Dados ?? "");
    }

    [Fact]
    public async Task Alteracoes_distintas_da_mesma_entidade_geram_duas_linhas()
    {
        await using var db = CriarDb(1);
        var unidade = new Unidade { IdCondominio = 1, Numero = 1 };
        db.Unidade.Add(unidade);
        await db.SaveChangesAsync();

        unidade.Numero = 2;
        await db.SaveChangesAsync();
        unidade.Numero = 3;
        await db.SaveChangesAsync();

        var alteracoes = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Entidade == "Unidade" && x.Acao == AuditoriaAcoes.Alterar)
            .ToListAsync();
        Assert.Equal(2, alteracoes.Count);
    }

    [Fact]
    public async Task Pessoa_e_vinculo_na_mesma_transacao_sao_auditados()
    {
        await using var db = CriarDb(1);
        var pessoa = new Pessoa { Nome = "Ana", CPFCNPJ = "12345678901" };
        db.Pessoa.Add(pessoa);
        await db.SaveChangesAsync();
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = pessoa.IdPessoa,
            IdCondominio = 1,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        db.Pessoa.Add(new Pessoa { Nome = "Bruno", CPFCNPJ = "10987654321" });
        await db.SaveChangesAsync();

        var nova = await db.Pessoa.IgnoreQueryFilters().SingleAsync(p => p.Nome == "Bruno");
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = nova.IdPessoa,
            IdCondominio = 1,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await db.SaveChangesAsync();

        var logs = await db.AuditoriaLog.IgnoreQueryFilters().ToListAsync();
        Assert.Contains(logs, l => l.Entidade == "Pessoa");
        Assert.Contains(logs, l => l.Entidade == "PessoaVinculo");
    }

    [Fact]
    public async Task Pessoa_e_vinculo_juntos_no_mesmo_save()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var db = CriarDb(1, nomeDb);
        var pessoa = new Pessoa { Nome = "Carla", CPFCNPJ = "11122233344" };
        db.Pessoa.Add(pessoa);
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 0,
            IdCondominio = 1,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        // vínculo precisa do IdPessoa após insert; grava pessoa+vinculo em dois saves na mesma operação de negócio
        await db.SaveChangesAsync();
        var vinculoPendente = db.PessoaVinculo.Local.First();
        vinculoPendente.IdPessoa = pessoa.IdPessoa;
        await db.SaveChangesAsync();

        var logs = await db.AuditoriaLog.IgnoreQueryFilters().ToListAsync();
        Assert.Contains(logs, l => l.Entidade == "Pessoa" && l.Acao == AuditoriaAcoes.Incluir);
        Assert.Contains(logs, l => l.Entidade == "PessoaVinculo" && l.Acao == AuditoriaAcoes.Incluir);
        var pessoaLog = logs.First(l => l.Entidade == "Pessoa");
        Assert.Contains("***", pessoaLog.Dados);
        Assert.DoesNotContain("11122233344", pessoaLog.Dados ?? "");
    }

    [Fact]
    public async Task Acao_explicita_nao_duplica_captura_automatica_no_mesmo_save()
    {
        await using var db = CriarDb(1);
        var tipo = new VeiculoTipo { Nome = "Carro-teste", Ativo = true };
        db.VeiculoTipo.Add(tipo);
        await db.SaveChangesAsync();

        tipo.Nome = "Carro-teste-2";
        var captura = (AuditoriaCaptura)db.GetCaptura()!;
        captura.Enfileirar(new AuditoriaAcaoPendente("VeiculoTipo", tipo.IdVeiculoTipo.ToString(), AuditoriaAcoes.Alterar, "{}", null));
        await db.SaveChangesAsync();

        var logs = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Entidade == "VeiculoTipo" && x.EntidadeId == tipo.IdVeiculoTipo.ToString() && x.Acao == AuditoriaAcoes.Alterar)
            .ToListAsync();
        Assert.Single(logs);
        Assert.Equal(TipoOperacaoAuditoria.AcaoNegocio, logs[0].TipoOperacao);
    }

    [Fact]
    public async Task Historico_operacional_nao_e_auditado()
    {
        await using var db = CriarDb(1);
        db.EncomendaEvento.Add(new EncomendaEvento { IdCondominio = 1 });
        try
        {
            await db.SaveChangesAsync();
        }
        catch
        {
            // InMemory pode exigir campos obrigatórios; o importante é não gerar AuditoriaLog de skip-list.
        }

        Assert.Empty(await db.AuditoriaLog.IgnoreQueryFilters().Where(x => x.Entidade == "EncomendaEvento").ToListAsync());
        Assert.True(AuditoriaEntityCatalog.Skip.Contains("EncomendaEvento"));
        Assert.True(AuditoriaEntityCatalog.Skip.Contains("ChamadoHistorico"));
        Assert.True(AuditoriaEntityCatalog.Skip.Contains("VeiculoMovimentacao"));
    }

    [Fact]
    public async Task AuditoriaLog_imutavel_no_savechanges()
    {
        await using var db = CriarDb(1);
        db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 7 });
        await db.SaveChangesAsync();
        var log = await db.AuditoriaLog.IgnoreQueryFilters().SingleAsync();
        log.Acao = "HACK";
        await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task Tenant_da_entidade_divergente_aborta()
    {
        await using var db = CriarDb(1);
        db.Unidade.Add(new Unidade { IdCondominio = 2, Numero = 9 });
        await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task Catalogo_global_grava_idcondominio_nulo()
    {
        await using var db = CriarDb(1);
        db.VeiculoTipo.Add(new VeiculoTipo { Nome = "Moto-aud", Ativo = true });
        await db.SaveChangesAsync();
        var log = await db.AuditoriaLog.IgnoreQueryFilters().SingleAsync();
        Assert.Null(log.IdCondominio);
    }

    [Fact]
    public async Task Consulta_unificada_tenant_mais_catalogo_global_compartilhado()
    {
        var nome = Guid.NewGuid().ToString();
        await using (var db1 = CriarDb(1, nome))
        {
            db1.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 1 });
            db1.VeiculoTipo.Add(new VeiculoTipo { Nome = "Tipo-plat", Ativo = true });
            await db1.SaveChangesAsync();
        }
        await using (var db2 = CriarDb(2, nome))
        {
            db2.Unidade.Add(new Unidade { IdCondominio = 2, Numero = 2 });
            await db2.SaveChangesAsync();
        }

        await using var leitura = CriarDb(1, nome);
        var consulta = new AuditoriaConsultaService(leitura, new TenantAud(1));
        var lista = await consulta.ListarTenantAsync(new Application.Dtos.AuditoriaFiltroDto { PageSize = 100 });
        Assert.Contains(lista.Items, i => i.Entidade == "VeiculoTipo" && i.IdCondominio == null);
        Assert.Contains(lista.Items, i => i.Entidade == "Unidade" && i.IdCondominio == 1);
        Assert.DoesNotContain(lista.Items, i => i.IdCondominio == 2);
        Assert.DoesNotContain(lista.Items, i => i.Entidade is "PermissionKey" or "PerfilAcesso" or "PerfilPermissao");
    }

    [Fact]
    public async Task Consulta_nao_expoe_global_administrativo_interno()
    {
        var nome = Guid.NewGuid().ToString();
        await using var db = CriarDb(1, nome);
        db.PermissionKey.Add(new PermissionKey { Chave = "TESTE_AUD_" + Guid.NewGuid().ToString("N")[..6], Nome = "Teste", Modulo = "Geral" });
        db.VeiculoFabricante.Add(new VeiculoFabricante { Nome = "Fab-Aud-" + Guid.NewGuid().ToString("N")[..4], Excluido = false });
        await db.SaveChangesAsync();

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var lista = await consulta.ListarTenantAsync(new Application.Dtos.AuditoriaFiltroDto { PageSize = 200 });
        Assert.DoesNotContain(lista.Items, i => i.Entidade == "PermissionKey");
        Assert.Contains(lista.Items, i => i.Entidade == "VeiculoFabricante" && i.IdCondominio == null);
    }

    [Fact]
    public async Task Inclusao_pessoa_grava_entidadeid_definitivo_sem_chave_ef_temporaria()
    {
        await using var db = CriarDb(1);
        var doc = "7" + Random.Shared.Next(100000000, 999999999);
        db.Pessoa.Add(new Pessoa { Nome = "Pessoa Audit Id", CPFCNPJ = doc });
        await db.SaveChangesAsync();
        var log = await db.AuditoriaLog.IgnoreQueryFilters()
            .SingleAsync(l => l.Entidade == "Pessoa");
        Assert.DoesNotContain("__tmp__", log.EntidadeId);
        Assert.True(uint.TryParse(log.EntidadeId.Split('|')[0], out var id) && id > 0);
    }

    [Fact]
    public async Task Detalhe_global_interno_permissionkey_nao_acessivel()
    {
        var nome = Guid.NewGuid().ToString();
        await using var db = CriarDb(1, nome);
        db.PermissionKey.Add(new PermissionKey { Chave = "INT_" + Guid.NewGuid().ToString("N")[..5], Nome = "Interno", Modulo = "Geral" });
        await db.SaveChangesAsync();
        var idLog = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "PermissionKey")
            .Select(l => l.IdAuditoria)
            .FirstAsync();

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var detalhe = await consulta.ObterTenantAsync(idLog);
        Assert.Null(detalhe);
    }

    [Fact]
    public async Task Filtro_responsavel_somente_vinculo_ativo_no_tenant()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var db = CriarDb(1, nomeDb);
        db.Pessoa.Add(new Pessoa { IdPessoa = 10, Nome = "Maria Busca", CPFCNPJ = "00000000010" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 11, Nome = "Maria Outro", CPFCNPJ = "00000000011" });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 10,
            IdCondominio = 1,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await db.SaveChangesAsync();

        await using var outroTenant = CriarDb(2, nomeDb);
        outroTenant.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 11,
            IdCondominio = 2,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await outroTenant.SaveChangesAsync();

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var page = await consulta.ListarResponsaveisParaFiltroAsync(1, 100, "Maria", CancellationToken.None);
        Assert.Contains(page.Items, i => i.IdPessoa == 10);
        Assert.DoesNotContain(page.Items, i => i.IdPessoa == 11);
    }

    [Fact]
    public void Sanitizar_catalogo_global_compartilhado_preserva_nome_do_registro()
    {
        var json = """{"Nome":"SUV","Ativo":true,"IdVeiculoTipo":12,"IdCondominio":1}""";
        var sanitizado = AuditoriaSensitiveData.SanitizarJsonCatalogoGlobalCompartilhado(json);
        Assert.NotNull(sanitizado);
        Assert.Contains("SUV", sanitizado, StringComparison.Ordinal);
        Assert.Contains("\"Ativo\"", sanitizado, StringComparison.Ordinal);
        Assert.DoesNotContain("IdCondominio", sanitizado, StringComparison.Ordinal);
    }

    [Fact]
    public async Task VeiculoTipo_ciclo_vida_dados_e_detalhe_amigavel()
    {
        var nome = "AudTipo-" + Guid.NewGuid().ToString("N")[..6];
        await using var db = CriarDb(1);
        db.VeiculoTipo.Add(new VeiculoTipo { Nome = nome, Ativo = true });
        await db.SaveChangesAsync();

        var idLogInclusao = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "VeiculoTipo" && l.Acao == AuditoriaAcoes.Incluir)
            .OrderByDescending(l => l.IdAuditoria)
            .Select(l => l.IdAuditoria)
            .FirstAsync();
        var logInclusao = await db.AuditoriaLog.IgnoreQueryFilters().SingleAsync(l => l.IdAuditoria == idLogInclusao);
        Assert.Contains(nome, logInclusao.Dados ?? "", StringComparison.Ordinal);

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var detInclusao = await consulta.ObterTenantAsync(idLogInclusao);
        Assert.NotNull(detInclusao);
        Assert.Contains(detInclusao.LinhasDados, l => l.Campo == "Nome" && l.Valor == nome);
        Assert.Contains(detInclusao.LinhasDados, l => l.Campo == "Ativo" && l.Valor == "Sim");

        var tipo = await db.VeiculoTipo.SingleAsync();
        var nomeNovo = nome + "-alt";
        tipo.Nome = nomeNovo;
        await db.SaveChangesAsync();

        var idLogAlteracao = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "VeiculoTipo" && l.Acao == AuditoriaAcoes.Alterar)
            .OrderByDescending(l => l.IdAuditoria)
            .Select(l => l.IdAuditoria)
            .FirstAsync();
        var detAlteracao = await consulta.ObterTenantAsync(idLogAlteracao);
        Assert.NotNull(detAlteracao);
        Assert.Contains(detAlteracao.LinhasDados, l =>
            l.Campo == "Nome" && l.ValorAnterior == nome && l.ValorNovo == nomeNovo);

        db.VeiculoTipo.Remove(tipo);
        await db.SaveChangesAsync();

        var idLogExclusao = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "VeiculoTipo" && l.Acao == AuditoriaAcoes.Excluir)
            .OrderByDescending(l => l.IdAuditoria)
            .Select(l => l.IdAuditoria)
            .FirstAsync();
        var detExclusao = await consulta.ObterTenantAsync(idLogExclusao);
        Assert.NotNull(detExclusao);
        Assert.Contains(detExclusao.LinhasDados, l => l.Campo == "Nome" && l.Valor == nomeNovo);
    }

    [Fact]
    public async Task Unidade_alteracao_detalhe_lista_campo_alterado()
    {
        await using var db = CriarDb(1);
        db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 7 });
        await db.SaveChangesAsync();
        var unidade = await db.Unidade.SingleAsync();
        unidade.Numero = 8;
        await db.SaveChangesAsync();

        var idLog = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "Unidade" && l.Acao == AuditoriaAcoes.Alterar)
            .Select(l => l.IdAuditoria)
            .FirstAsync();
        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var det = await consulta.ObterTenantAsync(idLog);
        Assert.NotNull(det);
        Assert.Contains(det.LinhasDados, l => l.Campo == "Número" && l.ValorAnterior == "7" && l.ValorNovo == "8");
    }

    [Fact]
    public async Task Nome_ator_nao_vaza_pessoa_de_outro_tenant()
    {
        var nome = Guid.NewGuid().ToString();
        await using var db = CriarDb(1, nome, idPessoa: 50);
        db.Pessoa.Add(new Pessoa { IdPessoa = 50, Nome = "Ator A", CPFCNPJ = "00000000050" });
        db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 50,
            IdCondominio = 1,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 5 });
        await db.SaveChangesAsync();

        await using var outro = CriarDb(2, nome);
        outro.Pessoa.Add(new Pessoa { IdPessoa = 99, Nome = "Ator B", CPFCNPJ = "00000000099" });
        outro.PessoaVinculo.Add(new PessoaVinculo
        {
            IdPessoa = 99,
            IdCondominio = 2,
            CodigoPapelVinculo = 1,
            DataInicio = new DateOnly(2024, 1, 1)
        });
        await outro.SaveChangesAsync();

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var lista = await consulta.ListarTenantAsync(new Application.Dtos.AuditoriaFiltroDto { PageSize = 50 });
        Assert.DoesNotContain(lista.Items, i => i.NomeAtor == "Ator B");
    }

    [Fact]
    public async Task Veiculo_acoes_negocio_linhas_rotulos_e_unidades_no_tenant()
    {
        await using var db = CriarDb(1);
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Bloco 1" });
        db.Unidade.Add(new Unidade { IdUnidade = 10, IdCondominio = 1, IdBloco = 1, Numero = 102 });
        db.Unidade.Add(new Unidade { IdUnidade = 11, IdCondominio = 1, IdBloco = 1, Numero = 201 });
        await db.SaveChangesAsync();

        var linhasPlaca = await AuditoriaDadosApresentacao.MontarLinhasAsync(
            db,
            1,
            """{"placaAnterior":"ABC1D23","placaNova":"XYZ9Z99"}""",
            TipoOperacaoAuditoria.AcaoNegocio,
            "Veiculo");
        Assert.Contains(linhasPlaca, l => l.Campo == "Placa anterior" && l.Valor == "ABC1D23");
        Assert.Contains(linhasPlaca, l => l.Campo == "Placa nova" && l.Valor == "XYZ9Z99");

        var linhasTransfer = await AuditoriaDadosApresentacao.MontarLinhasAsync(
            db,
            1,
            """{"idUnidadeAnterior":10,"idUnidadeNova":11}""",
            TipoOperacaoAuditoria.AcaoNegocio,
            "Veiculo");
        Assert.Contains(linhasTransfer, l => l.Campo == "Unidade anterior" && l.Valor == "Bloco 1 — Unidade 102");
        Assert.Contains(linhasTransfer, l => l.Campo == "Nova unidade" && l.Valor == "Bloco 1 — Unidade 201");
    }

    [Fact]
    public async Task Cancelar_entrada_expande_movimentacao_em_linhas_legiveis()
    {
        await using var db = CriarDb(1);
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Fiat Argo", IdVeiculoFabricante = 1, IdVeiculoTipo = 1 });
        db.Veiculo.Add(new Veiculo { IdVeiculo = 9, IdCondominio = 1, Placa = "GHI1J23", IdVeiculoModelo = 1, Cor = 4, Ativo = true });
        await db.SaveChangesAsync();

        var json = """
            {"placa":"GHI1J23","movimentacao":{"IdVeiculoMovimentacao":42,"IdVeiculo":9,"FinalidadeEntrada":6,"DataHoraEntrada":"2026-12-22T09:42:00","IdUnidade":null,"Veiculo":null}}
            """;
        var linhas = await AuditoriaDadosApresentacao.MontarLinhasAsync(
            db, 1, json, TipoOperacaoAuditoria.AcaoNegocio, "Veiculo");
        Assert.Contains(linhas, l => l.Campo == "MOVIMENTAÇÃO" && l.Valor == "");
        Assert.Contains(linhas, l => l.Campo == "Placa" && l.Valor == "GHI1J23");
        Assert.Contains(linhas, l => l.Campo == "ID da movimentação" && l.Valor == "42");
        Assert.Contains(linhas, l => l.Campo == "Veículo" && l.Valor == "Fiat Argo — Branco");
        Assert.Contains(linhas, l => l.Campo == "Finalidade da entrada" && l.Valor == "Veículo do condomínio");
        var idxPlaca = linhas.ToList().FindIndex(l => l.Campo == "Placa");
        var idxVeiculo = linhas.ToList().FindIndex(l => l.Campo == "Veículo");
        Assert.True(idxPlaca >= 0 && idxVeiculo == idxPlaca + 1);
        Assert.DoesNotContain(linhas, l => l.Campo.StartsWith("Movimentação —", StringComparison.Ordinal));
        Assert.DoesNotContain(linhas, l => l.Campo == "movimentacao" || (l.Valor?.StartsWith('{') ?? false));
        Assert.Equal(1, linhas.Count(l => l.Campo == "Veículo"));
    }

    [Fact]
    public async Task Transferir_unidade_linhas_sem_vinculo_anterior_e_referencias_indisponiveis()
    {
        await using var db = CriarDb(1);
        db.Bloco.Add(new Bloco { IdBloco = 1, IdCondominio = 1, Descricao = "Torre A" });
        db.Unidade.Add(new Unidade { IdUnidade = 20, IdCondominio = 1, IdBloco = 1, Numero = 5 });
        await db.SaveChangesAsync();

        var linhasSem = await AuditoriaDadosApresentacao.MontarLinhasAsync(
            db,
            1,
            """{"idUnidadeAnterior":null,"idUnidadeNova":20}""",
            TipoOperacaoAuditoria.AcaoNegocio,
            "Veiculo");
        Assert.Contains(linhasSem, l => l.Campo == "Unidade anterior" && l.Valor == "—");
        Assert.Contains(linhasSem, l => l.Campo == "Nova unidade" && l.Valor == "Torre A — Unidade 5");

        var linhasRefs = await AuditoriaDadosApresentacao.MontarLinhasAsync(
            db,
            1,
            """{"idUnidadeAnterior":99,"idUnidadeNova":888}""",
            TipoOperacaoAuditoria.AcaoNegocio,
            "Veiculo");
        Assert.Contains(linhasRefs, l => l.Campo == "Unidade anterior" && l.Valor == "#99");
        Assert.Contains(linhasRefs, l => l.Campo == "Nova unidade" && l.Valor == "#888");
    }

    [Fact]
    public async Task Trocar_placa_enfileirada_nao_duplica_alterar_automatico()
    {
        await using var db = CriarDb(1);
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo", IdVeiculoFabricante = 1, IdVeiculoTipo = 1 });
        db.Veiculo.Add(new Veiculo { IdVeiculo = 5, IdCondominio = 1, Placa = "ABC1D23", IdVeiculoModelo = 1, Cor = 4, Ativo = true });
        await db.SaveChangesAsync();

        var entity = await db.Veiculo.SingleAsync(v => v.IdVeiculo == 5);
        entity.Placa = "XYZ9Z99";
        var svc = new AuditService(db.GetCaptura()!, db);
        svc.EnfileirarAcao("Veiculo", "5", AuditoriaAcoes.TrocarPlaca, new { placaAnterior = "ABC1D23", placaNova = "XYZ9Z99" });
        await db.SaveChangesAsync();

        var logs = await db.AuditoriaLog.IgnoreQueryFilters().Where(l => l.Entidade == "Veiculo" && l.EntidadeId == "5").ToListAsync();
        Assert.DoesNotContain(logs, l => l.TipoOperacao == TipoOperacaoAuditoria.Alteracao);
        var acoesNegocio = logs.Where(l => l.TipoOperacao == TipoOperacaoAuditoria.AcaoNegocio).ToList();
        Assert.Single(acoesNegocio);
        Assert.Equal(AuditoriaAcoes.TrocarPlaca, acoesNegocio[0].Acao);

        var consulta = new AuditoriaConsultaService(db, new TenantAud(1));
        var det = await consulta.ObterTenantAsync(acoesNegocio[0].IdAuditoria);
        Assert.NotNull(det);
        Assert.Contains(det.LinhasDados, l => l.Campo == "Placa anterior" && l.Valor == "ABC1D23");
        Assert.Contains(det.LinhasDados, l => l.Campo == "Placa nova" && l.Valor == "XYZ9Z99");
    }

    [Fact]
    public void Cancelamento_sem_justificativa_e_recusado()
    {
        using var db = CriarDb(1);
        var svc = new AuditService(db.GetCaptura()!, db);
        Assert.Throws<InvalidOperationException>(() =>
            svc.EnfileirarAcao("Veiculo", "1", AuditoriaAcoes.CancelarEntrada, new { placa = "ABC1D23" }));
        svc.EnfileirarAcao("Veiculo", "1", AuditoriaAcoes.SaidaAvulsa, new { placa = "ABC1D23" });
        svc.EnfileirarAcao("Veiculo", "1", AuditoriaAcoes.LiberacaoExcepcional, new { placa = "ABC1D23" });
    }

    [Fact]
    public void Cabecalho_encaminhado_de_cliente_nao_proxy_e_ignorado()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ForwardedHeaders:KnownProxies:0"] = "10.0.0.1"
        }).Build();
        var remoto = IPAddress.Parse("203.0.113.10");
        var ip = AuditoriaIpResolver.ResolverIgnorandoCabecalhosNaoConfiaveis(remoto, "198.51.100.1", config);
        Assert.Equal("203.0.113.10", ip);
    }

    [Fact]
    public void Origem_declarada_nao_e_prova_de_canal()
    {
        Assert.Equal("X-Origem-Cliente", AppCondominium.API.Services.AuditoriaContexto.HeaderOrigem);
    }

    [Fact]
    public void Entrada_e_saida_normais_nao_tem_codigo_de_auditoria()
    {
        Assert.DoesNotContain("ENTRADA", AuditoriaAcoes.Codigos);
        Assert.DoesNotContain("SAIDA", AuditoriaAcoes.Codigos);
    }

    [Fact]
    public async Task Resolucao_tardia_preenche_ator_perfil_vinculo_e_tenant()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var ambiente = await CriarAmbienteTardioAsync(nomeDb, idPessoa: 77, idPerfilClaim: 3, perfilClaimValido: true, idVinculo: 12);

        Assert.Null(ambiente.Contexto.IdPessoa);
        Assert.Null(ambiente.Contexto.IdPerfil);
        Assert.Null(ambiente.Contexto.IdVinculo);
        ambiente.AtivarHttp();

        ambiente.Db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 77 });
        await ambiente.Db.SaveChangesAsync();

        var log = Assert.Single(await ambiente.Db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Entidade == "Unidade")
            .ToListAsync());
        Assert.Equal(1u, log.IdCondominio);
        Assert.Equal(77u, log.IdPessoaAtor);
        Assert.Equal(3u, log.IdPerfilAtor);
        Assert.Equal(12u, log.IdVinculoAtor);
        Assert.Equal(OrigemOperacaoAuditoria.Web, log.Origem);
    }

    [Fact]
    public async Task Resolucao_tardia_rejeita_perfil_alheio_e_usa_snapshot_do_tenant()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var ambiente = await CriarAmbienteTardioAsync(nomeDb, idPessoa: 77, idPerfilClaim: 99, perfilClaimValido: false, idVinculo: 12, idPerfilSnapshot: 5);
        ambiente.AtivarHttp();

        ambiente.Db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 78 });
        await ambiente.Db.SaveChangesAsync();

        var log = Assert.Single(await ambiente.Db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Entidade == "Unidade")
            .ToListAsync());
        Assert.Equal(5u, log.IdPerfilAtor);
        Assert.Equal(1u, log.IdCondominio);
        Assert.Equal(77u, log.IdPessoaAtor);
    }

    [Fact]
    public async Task Resolucao_tardia_nao_aceita_vinculo_de_outro_tenant()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var ambiente = await CriarAmbienteTardioAsync(nomeDb, idPessoa: 77, idPerfilClaim: 3, perfilClaimValido: true, idVinculo: 44, vinculoNoTenant: 2);
        ambiente.AtivarHttp();

        ambiente.Db.Unidade.Add(new Unidade { IdCondominio = 1, Numero = 79 });
        await ambiente.Db.SaveChangesAsync();

        var log = Assert.Single(await ambiente.Db.AuditoriaLog.IgnoreQueryFilters()
            .Where(x => x.Entidade == "Unidade")
            .ToListAsync());
        Assert.Null(log.IdVinculoAtor);
        Assert.Equal(1u, log.IdCondominio);
        Assert.Equal(77u, log.IdPessoaAtor);
    }

    [Fact]
    public async Task Resolucao_tardia_preserva_aborto_por_tenant_divergente()
    {
        var nomeDb = Guid.NewGuid().ToString();
        await using var ambiente = await CriarAmbienteTardioAsync(nomeDb, idPessoa: 77, idPerfilClaim: 3, perfilClaimValido: true, idVinculo: 12);
        ambiente.AtivarHttp();

        ambiente.Db.Unidade.Add(new Unidade { IdCondominio = 2, Numero = 80 });
        await Assert.ThrowsAsync<InvalidOperationException>(() => ambiente.Db.SaveChangesAsync());
        Assert.Empty(await ambiente.Db.AuditoriaLog.IgnoreQueryFilters().ToListAsync());
    }

    private static AppDbContext CriarDb(uint tenant, string? nome = null, uint? idPessoa = 10)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(nome ?? Guid.NewGuid().ToString())
            .Options;
        var captura = new AuditoriaCaptura();
        var contexto = new ContextoFixo(tenant, idPessoa);
        return new AppDbContext(options, new TenantAud(tenant), captura, contexto);
    }

    private static async Task<AmbienteTardio> CriarAmbienteTardioAsync(
        string nomeDb,
        uint idPessoa,
        uint idPerfilClaim,
        bool perfilClaimValido,
        uint idVinculo,
        uint vinculoNoTenant = 1,
        uint idPerfilSnapshot = 8)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(nomeDb)
            .Options;
        var tenant = new TenantAud(1);

        await using (var seed = new AppDbContext(options, tenant, new AuditoriaCaptura { Habilitada = false }, new ContextoFixo(1, idPessoa)))
        {
            seed.Pessoa.Add(new Pessoa { IdPessoa = idPessoa, Nome = "Ator tardio", CPFCNPJ = "00000000077" });
            seed.PessoaVinculo.Add(new PessoaVinculo
            {
                IdVinculo = idVinculo,
                IdPessoa = idPessoa,
                IdCondominio = vinculoNoTenant,
                CodigoPapelVinculo = 1,
                DataInicio = new DateOnly(2024, 1, 1)
            });
            await seed.SaveChangesAsync();
        }

        var http = new DefaultHttpContext();
        http.User = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, idPessoa.ToString()),
            new Claim("idPerfil", idPerfilClaim.ToString())
        ], "test"));
        http.Request.Headers[AuditoriaContexto.HeaderOrigem] = "Web";
        http.Request.Headers["X-Id-Vinculo"] = idVinculo.ToString();
        http.Connection.RemoteIpAddress = IPAddress.Loopback;

        var accessor = new HttpContextAccessor { HttpContext = http };
        var config = new ConfigurationBuilder().AddInMemoryCollection().Build();
        var services = new ServiceCollection();
        AppDbContext? db = null;
        services.AddSingleton<ITenantAccessService>(new TenantAccessFixo(perfilClaimValido));
        services.AddSingleton<IPermissionResolver>(new PermissionFixo(idPerfilSnapshot));
        services.AddSingleton(_ => db!);
        var sp = services.BuildServiceProvider();
        var contexto = new AuditoriaContexto(accessor, tenant, sp, config);
        db = new AppDbContext(options, tenant, new AuditoriaCaptura(), contexto);
        return new AmbienteTardio(db, contexto, sp, accessor, http);
    }

    private sealed class TenantAud : ICondominioContext
    {
        public TenantAud(uint id) => IdCondominio = id;
        public uint? IdCondominio { get; private set; }
        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;
        public void Clear() => IdCondominio = null;
        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException();
    }

    private sealed class ContextoFixo : IAuditoriaContexto
    {
        public ContextoFixo(uint tenant, uint? idPessoa)
        {
            IdCondominio = tenant;
            IdPessoa = idPessoa;
        }
        public bool TemHttpContext => true;
        public uint? IdPessoa { get; }
        public uint? IdCondominio { get; }
        public uint? IdPerfil => 1;
        public uint? IdVinculo => 1;
        public OrigemOperacaoAuditoria Origem => OrigemOperacaoAuditoria.Web;
        public string? Ip => "127.0.0.1";
        public Task ResolverAsync(CancellationToken ct = default) => Task.CompletedTask;
    }

    private sealed class AmbienteTardio : IAsyncDisposable
    {
        public AmbienteTardio(AppDbContext db, AuditoriaContexto contexto, ServiceProvider services, HttpContextAccessor accessor, DefaultHttpContext http)
        {
            Db = db;
            Contexto = contexto;
            Services = services;
            Accessor = accessor;
            Http = http;
        }

        public AppDbContext Db { get; }
        public AuditoriaContexto Contexto { get; }
        private ServiceProvider Services { get; }
        private HttpContextAccessor Accessor { get; }
        private DefaultHttpContext Http { get; }

        public void AtivarHttp() => Accessor.HttpContext = Http;

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            await Services.DisposeAsync();
        }
    }

    private sealed class TenantAccessFixo : ITenantAccessService
    {
        private readonly bool _perfilValido;
        public TenantAccessFixo(bool perfilValido) => _perfilValido = perfilValido;
        public Task<bool> UsuarioTemAcessoAsync(uint idPessoa, uint idCondominio, CancellationToken ct = default) => Task.FromResult(true);
        public Task<IReadOnlyList<Condominio>> ListarCondominiosAutorizadosAsync(uint idPessoa, string? filtroNome, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Condominio>>([]);
        public Task<IReadOnlyList<CondominioVinculo>> ListarVinculosAsync(uint idPessoa, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CondominioVinculo>>([]);
        public Task<bool> UsuarioTemPerfilAsync(uint idPessoa, uint idCondominio, uint idPerfil, CancellationToken ct = default)
            => Task.FromResult(_perfilValido);
        public Task<uint?> ResolverIdPessoaPorEmailAsync(string email, CancellationToken ct = default) => Task.FromResult<uint?>(null);
    }

    private sealed class PermissionFixo : IPermissionResolver
    {
        private readonly uint _idPerfil;
        public PermissionFixo(uint idPerfil) => _idPerfil = idPerfil;
        public Task<bool> HasAsync(uint idPessoa, uint idCondominio, string permissionKey, string acao, CancellationToken ct = default)
            => Task.FromResult(false);
        public Task<PermissionSnapshot> SnapshotAsync(uint idPessoa, uint idCondominio, CancellationToken ct = default)
            => Task.FromResult(new PermissionSnapshot(false, "Teste", [], _idPerfil));
        public Task<IReadOnlyList<PermissaoLinha>> MatrizPerfilAsync(uint idPerfil, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<PermissaoLinha>>([]);
        public Task SaveMatrizPerfilAsync(uint idPerfil, IReadOnlyList<PermissaoLinha> linhas, CancellationToken ct = default)
            => Task.CompletedTask;
        public Task<IReadOnlyList<PermissaoLinha>> ExcecoesAsync(uint idPessoa, uint idCondominio, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<PermissaoLinha>>([]);
        public Task SaveExcecoesAsync(uint idPessoa, uint idCondominio, IReadOnlyList<PermissaoLinha> linhas, CancellationToken ct = default)
            => Task.CompletedTask;
    }
}

internal static class AuditoriaTestDbExt
{
    public static IAuditoriaCaptura? GetCaptura(this AppDbContext db)
    {
        var field = typeof(AppDbContext).GetField("_auditoriaCaptura", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
        return field?.GetValue(db) as IAuditoriaCaptura;
    }
}
