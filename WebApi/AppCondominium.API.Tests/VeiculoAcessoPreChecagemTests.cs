using AppCondominium.Application.Common;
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
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoAcessoPreChecagemTests
{
    [Fact]
    public async Task Saida_avulsa_finalidade_veiculo_condominio_sem_unidade_grava_historico_e_auditoria_sem_corrente()
    {
        const uint tenant = 1;
        const uint idVeiculo = 88;
        const uint idPessoa = 10;

        await using var db = CriarDbComAuditoria(tenant);
        db.Condominio.Add(new Condominio { IdCondominio = tenant, Nome = "Teste" });
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo" });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculo,
            IdCondominio = tenant,
            Placa = "GHI1J23",
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
            IdUnidade = null,
        });
        await db.SaveChangesAsync();

        var audit = new AuditService(db.GetCaptura()!, db);
        var svc = new VeiculoAcessoService(db, new CadastroNop(), audit, new PermNop());

        var dto = await svc.SaidaAvulsaAsync(
            new VeiculoSaidaAvulsaRequest
            {
                IdVeiculo = idVeiculo,
                FinalidadeEntrada = (byte)FinalidadeEntradaVeiculoCodigo.VeiculoCondominio,
                IdUnidade = null,
                ConfirmarSaidaAvulsa = true,
            },
            idPessoa);

        Assert.True(dto.IdVeiculoMovimentacao > 0);
        Assert.True(dto.SaidaAvulsa);
        Assert.Null(dto.DataHoraEntrada);

        Assert.False(await db.VeiculoMovimentacao.AnyAsync(m => m.IdVeiculo == idVeiculo));
        Assert.True(await db.VeiculoMovimentacaoHistorico.AnyAsync(h => h.IdVeiculoMovimentacao == dto.IdVeiculoMovimentacao));

        var logs = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "Veiculo" && l.EntidadeId == idVeiculo.ToString() && l.Acao == AuditoriaAcoes.SaidaAvulsa)
            .ToListAsync();
        Assert.Single(logs);
        Assert.Equal(TipoOperacaoAuditoria.AcaoNegocio, logs[0].TipoOperacao);
        Assert.DoesNotContain(await db.AuditoriaLog.IgnoreQueryFilters().ToListAsync(),
            l => l.TipoOperacao == TipoOperacaoAuditoria.Inclusao && l.Entidade == "VeiculoMovimentacao");
    }

    [Fact]
    public async Task PreChecar_entrada_unidade_no_limite_modo_alertar_retorna_alerta_unidade_com_confirmacao()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 20;

        await using var db = CriarDb(tenant);
        await SeedCenarioLimiteUnidadeAsync(db, tenant, idUnidade, idVeiculoEntrando);

        var svc = new VeiculoAcessoService(db, new CadastroNop(), new AuditNop(), new PermNop());

        var req = new VeiculoEntradaRequest
        {
            IdVeiculo = idVeiculoEntrando,
            FinalidadeEntrada = 1,
            IdUnidade = idUnidade,
        };

        var sw = System.Diagnostics.Stopwatch.StartNew();
        var dto = await svc.PreChecarEntradaAsync(req);
        sw.Stop();

        Assert.Equal(VeiculoAcessoCodigos.AlertaUnidade, dto.Codigo);
        Assert.True(dto.ExigeConfirmacao);
        Assert.NotNull(dto.AlertaLimiteUnidade);
        Assert.Equal(1, dto.AlertaLimiteUnidade!.VeiculosPresentesUnidade);
        Assert.True(sw.ElapsedMilliseconds < 3000, $"Pré-check demorou {sw.ElapsedMilliseconds} ms (esperado < 3s em memória).");
    }

    [Fact]
    public async Task Confirmar_entrada_liberacao_excepcional_grava_auditoria_acao_negocio_unica()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 20;

        await using var db = CriarDbComAuditoria(tenant);
        await SeedCenarioLimiteUnidadeAsync(db, tenant, idUnidade, idVeiculoEntrando, ModoControleLimiteVagasCodigo.Bloquear);
        var audit = new AuditService(db.GetCaptura()!, db);
        var svc = new VeiculoAcessoService(db, new CadastroNop(), audit, new PermNop());

        var req = new VeiculoEntradaRequest
        {
            IdVeiculo = idVeiculoEntrando,
            FinalidadeEntrada = 1,
            IdUnidade = idUnidade,
            ConfirmarLiberacaoExcepcional = true,
        };

        await svc.ConfirmarEntradaAsync(req, idPessoa: 10);

        var logs = await db.AuditoriaLog.IgnoreQueryFilters()
            .Where(l => l.Entidade == "Veiculo" && l.EntidadeId == idVeiculoEntrando.ToString())
            .ToListAsync();

        var liberacao = logs.Where(l => l.Acao == AuditoriaAcoes.LiberacaoExcepcional).ToList();
        Assert.Single(liberacao);
        Assert.Equal(TipoOperacaoAuditoria.AcaoNegocio, liberacao[0].TipoOperacao);
        Assert.Contains("DEF1234", liberacao[0].Dados ?? "");
        Assert.Contains("limiteVagasUnidade", liberacao[0].Dados ?? "");
        Assert.Contains("veiculosPresentesUnidade", liberacao[0].Dados ?? "");
        Assert.Contains("idMovimentacao", liberacao[0].Dados ?? "");
        Assert.DoesNotContain(logs, l => l.TipoOperacao == TipoOperacaoAuditoria.Inclusao);
    }

    [Fact]
    public async Task PreChecar_entrada_unidade_e_capacidade_geral_retorna_alerta_capacidade_anexo()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 32;

        await using var db = CriarDb(tenant);
        await SeedCenarioUnidadeECapacidadeGeralAsync(db, tenant, idUnidade, idVeiculoEntrando);

        var svc = new VeiculoAcessoService(db, new CadastroNop(), new AuditNop(), new PermNop());
        var dto = await svc.PreChecarEntradaAsync(new VeiculoEntradaRequest
        {
            IdVeiculo = idVeiculoEntrando,
            FinalidadeEntrada = 1,
            IdUnidade = idUnidade,
        });

        Assert.Equal(VeiculoAcessoCodigos.AlertaUnidade, dto.Codigo);
        Assert.NotNull(dto.AlertaLimiteUnidade);
        Assert.NotNull(dto.AlertaCapacidadeGeral);
        Assert.Equal(1, dto.AlertaCapacidadeGeral!.CapacidadeGeral);
        Assert.True(dto.AlertaCapacidadeGeral.VeiculosPresentesGeral >= 1);
    }

    [Fact]
    public async Task RegrasLimite_entrada_unidade_no_limite_modo_alertar_retorna_alerta_unidade()
    {
        const uint tenant = 1;
        const uint idUnidade = 10;
        const uint idVeiculoEntrando = 20;

        await using var db = CriarDb(tenant);
        await SeedCenarioLimiteUnidadeAsync(db, tenant, idUnidade, idVeiculoEntrando);
        var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == idVeiculoEntrando);
        var limite = new VeiculoRegrasLimite(db);

        var sw = System.Diagnostics.Stopwatch.StartNew();
        var pendencia = await limite.AvaliarEntradaAsync(
            veiculo, 1, idUnidade, veiculo.Placa, confirmarAlertaUnidade: false, confirmarAlertaCapacidade: false,
            confirmarLiberacaoExcepcional: false, CancellationToken.None);
        sw.Stop();

        Assert.NotNull(pendencia);
        Assert.Equal(VeiculoAcessoCodigos.AlertaUnidade, pendencia!.Codigo);
        Assert.True(sw.ElapsedMilliseconds < 2000, $"Avaliação demorou {sw.ElapsedMilliseconds} ms.");
    }

    private static AppDbContext CriarDb(uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppDbContext(options, new TenantFixo(tenant));
    }

    private static AppDbContext CriarDbComAuditoria(uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var captura = new AuditoriaCaptura();
        var contexto = new ContextoAuditoriaFixo(tenant, 10);
        return new AppDbContext(options, new TenantFixo(tenant), captura, contexto);
    }

    private static async Task SeedCenarioLimiteUnidadeAsync(
        AppDbContext db,
        uint tenant,
        uint idUnidade,
        uint idVeiculoEntrando,
        ModoControleLimiteVagasCodigo modo = ModoControleLimiteVagasCodigo.Alertar)
    {
        const uint idVeiculoPresente = 21;
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Teste",
            ModoControleLimiteVagas = (byte)modo,
            QuantidadeVagas = 3,
        });
        db.Unidade.Add(new Unidade
        {
            IdUnidade = idUnidade,
            IdCondominio = tenant,
            Numero = 101,
            QuantidadeVagas = 1,
        });
        db.VeiculoModelo.Add(new VeiculoModelo
        {
            IdVeiculoModelo = 1,
            Nome = "Modelo",
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoPresente,
            IdCondominio = tenant,
            Placa = "ABC1D23",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoEntrando,
            IdCondominio = tenant,
            Placa = "DEF1234",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 100,
            IdCondominio = tenant,
            IdVeiculo = idVeiculoPresente,
            IdUnidade = idUnidade,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 1,
        });
        await db.SaveChangesAsync();
    }

    private static async Task SeedCenarioUnidadeECapacidadeGeralAsync(
        AppDbContext db,
        uint tenant,
        uint idUnidade,
        uint idVeiculoEntrando)
    {
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Teste",
            ModoControleLimiteVagas = (byte)ModoControleLimiteVagasCodigo.Alertar,
            QuantidadeVagas = 1,
        });
        db.Unidade.Add(new Unidade
        {
            IdUnidade = idUnidade,
            IdCondominio = tenant,
            Numero = 101,
            QuantidadeVagas = 1,
        });
        db.VeiculoModelo.Add(new VeiculoModelo { IdVeiculoModelo = 1, Nome = "Modelo" });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = 50,
            IdCondominio = tenant,
            Placa = "PRE1",
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 501,
            IdCondominio = tenant,
            IdVeiculo = 50,
            IdUnidade = null,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 6,
        });
        const uint idNaUnidade = 51;
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idNaUnidade,
            IdCondominio = tenant,
            Placa = "UNI101",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        db.VeiculoMovimentacao.Add(new VeiculoMovimentacao
        {
            IdVeiculoMovimentacao = 502,
            IdCondominio = tenant,
            IdVeiculo = idNaUnidade,
            IdUnidade = idUnidade,
            DataHoraEntrada = DateTime.Now,
            IdPessoaEntrada = 1,
            FinalidadeEntrada = 1,
        });
        db.Veiculo.Add(new Veiculo
        {
            IdVeiculo = idVeiculoEntrando,
            IdCondominio = tenant,
            Placa = "ABC1D23",
            IdUnidade = idUnidade,
            IdVeiculoModelo = 1,
            Cor = 12,
            Ativo = true,
        });
        await db.SaveChangesAsync();
    }

    private sealed class ContextoAuditoriaFixo(uint tenant, uint? idPessoa) : IAuditoriaContexto
    {
        public bool TemHttpContext => true;
        public uint? IdPessoa { get; } = idPessoa;
        public uint? IdCondominio { get; } = tenant;
        public uint? IdPerfil => 1;
        public uint? IdVinculo => 1;
        public OrigemOperacaoAuditoria Origem => OrigemOperacaoAuditoria.Web;
        public string? Ip => "127.0.0.1";
        public Task ResolverAsync(CancellationToken ct = default) => Task.CompletedTask;
    }

    private sealed class TenantFixo(uint id) : ICondominioContext
    {
        public uint? IdCondominio { get; private set; } = id;

        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;

        public void Clear() => IdCondominio = null;

        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }

    private sealed class AuditNop : IAuditService
    {
        public void EnfileirarAcao(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null) { }

        public Task RegistrarAcaoAsync(string entidade, string entidadeId, string acao, object? dados = null, string? justificativa = null,
            CancellationToken ct = default) => Task.CompletedTask;
    }

    private sealed class CadastroNop : IVeiculoCadastroService
    {
        public Task<PagedResult<VeiculoListaDto>> ListarAsync(int page, int pageSize, bool? ativo, uint? idUnidade, string? placa,
            CancellationToken ct = default) => throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default) => throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();

        public Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default) =>
            throw new NotImplementedException();
    }

    private sealed class PermNop : IPermissionResolver
    {
        public Task<bool> HasAsync(uint idPessoa, uint idCondominio, string permissionKey, string acao, CancellationToken ct = default) =>
            Task.FromResult(true);

        public Task<AppCondominium.Application.Authorization.PermissionSnapshot> SnapshotAsync(uint idPessoa, uint idCondominio,
            CancellationToken ct = default) =>
            Task.FromResult(new AppCondominium.Application.Authorization.PermissionSnapshot(true, "Teste", Array.Empty<string>()));

        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> MatrizPerfilAsync(uint idPerfil,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());

        public Task SaveMatrizPerfilAsync(uint idPerfil, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas,
            CancellationToken ct = default) => Task.CompletedTask;

        public Task<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>> ExcecoesAsync(uint idPessoa, uint idCondominio,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha>>(Array.Empty<AppCondominium.Application.Authorization.PermissaoLinha>());

        public Task SaveExcecoesAsync(uint idPessoa, uint idCondominio, IReadOnlyList<AppCondominium.Application.Authorization.PermissaoLinha> linhas,
            CancellationToken ct = default) => Task.CompletedTask;
    }
}