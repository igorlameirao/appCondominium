using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MySqlConnector;
using Xunit;
using Xunit.Abstractions;

namespace AppCondominium.API.Tests;

/// <summary>Consultas somente leitura no RDS (túnel SSH via AddInfrastructure + APP_INTEGRATION_RDS=1).</summary>
[Trait("Category", "RdsIntegration")]
public class FinanceiroHomologacaoRdsReadTests
{
    private readonly ITestOutputHelper _output;

    public FinanceiroHomologacaoRdsReadTests(ITestOutputHelper output) => _output = output;

    private static bool Habilitado =>
        string.Equals(Environment.GetEnvironmentVariable("APP_INTEGRATION_RDS"), "1", StringComparison.Ordinal);

    [Fact]
    public async Task Rds_financeiro_logins_homologacao_readonly()
    {
        if (!Habilitado)
        {
            _output.WriteLine("Ignorado: defina APP_INTEGRATION_RDS=1 e túnel SSH ativo.");
            return;
        }

        var sp = RdsIntegrationTests.CriarServicos();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var identificacao = scope.ServiceProvider.GetRequiredService<IUsuarioIdentificacaoService>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();

        LogarAlvoConexao(config, _output);

        var totalPf = await db.Pessoafisica.IgnoreQueryFilters().CountAsync();
        var totalVinculos = await db.PessoaVinculo.IgnoreQueryFilters().CountAsync();
        _output.WriteLine($"Totais (IgnoreQueryFilters): pessoafisica={totalPf} PessoaVinculo={totalVinculos}");
        _output.WriteLine(string.Empty);

        var loginsHomologacao = new[] { "danilombravo@outlook.com.br", "danilombravo@msn.com.br" };
        var hoje = PessoaVinculoAtivo.HojeUtc();

        await BuscarCandidatosPorTrechoAsync(db, "danilombravo");

        foreach (var usuario in loginsHomologacao)
        {
            _output.WriteLine($"======== login «{usuario}» (mesmo fluxo da API) ========");
            var pf = await identificacao.ResolverPessoafisicaPorUsuarioAsync(usuario);
            if (pf?.IdPessoa == null)
            {
                _output.WriteLine("UsuarioIdentificacaoService: não resolveu IdPessoa.");
                _output.WriteLine("(A API só localiza por e-mail em pessoafisica.email ou CPF em pessoa.CPFCNPJ.)");
                continue;
            }

            var nome = await db.Pessoa.IgnoreQueryFilters()
                .AsNoTracking()
                .Where(p => p.IdPessoa == pf.IdPessoa)
                .Select(p => p.Nome)
                .FirstOrDefaultAsync();

            var emailCadastro = await db.Pessoafisica.IgnoreQueryFilters()
                .AsNoTracking()
                .Where(p => p.IdPessoa == pf.IdPessoa)
                .Select(p => p.Email)
                .FirstOrDefaultAsync();

            var cpf = await db.Pessoa.IgnoreQueryFilters()
                .AsNoTracking()
                .Where(p => p.IdPessoa == pf.IdPessoa)
                .Select(p => p.CPFCNPJ)
                .FirstOrDefaultAsync();

            _output.WriteLine(
                $"Resolvido IdPessoa={pf.IdPessoa} Nome={nome} emailCadastro={emailCadastro} CPFCNPJ={cpf}");

            await DumpVinculosEElegibilidadeAsync(db, pf.IdPessoa.Value, hoje);
            _output.WriteLine(string.Empty);
        }

        _output.WriteLine("======== amostra: Proprietário ativo (PF com e-mail cadastrado) ========");
        var proprietariosComEmail = await (
            from v in db.PessoaVinculo.IgnoreQueryFilters()
            join pf in db.Pessoafisica.IgnoreQueryFilters() on v.IdPessoa equals pf.IdPessoa
            where v.IdUnidade != null
                  && v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario
                  && v.DataInicio != null
                  && v.DataInicio <= hoje
                  && (v.DataFim == null || v.DataFim >= hoje)
                  && pf.Email != null
                  && pf.Email != ""
            orderby pf.Email
            select new { pf.Email, pf.IdPessoa, v.IdCondominio, v.IdUnidade }
        ).Take(15).ToListAsync();

        if (proprietariosComEmail.Count == 0)
        {
            var propSemEmail = await db.PessoaVinculo.IgnoreQueryFilters()
                .CountAsync(v => v.IdUnidade != null
                                 && v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario
                                 && v.DataInicio != null
                                 && v.DataInicio <= hoje
                                 && (v.DataFim == null || v.DataFim >= hoje));
            _output.WriteLine(
                $"Nenhum Proprietário ativo com e-mail em pessoafisica. " +
                $"Total Proprietário ativo (incl. PJ/sem e-mail): {propSemEmail}");
        }
        else
        {
            foreach (var row in proprietariosComEmail)
            {
                _output.WriteLine(
                    $"  {row.Email} pessoa={row.IdPessoa} condo={row.IdCondominio} unidade={row.IdUnidade}");
            }
        }
    }

    private static void LogarAlvoConexao(IConfiguration config, ITestOutputHelper output)
    {
        var cs = config.GetConnectionString("DefaultConnection") ?? "";
        try
        {
            var b = new MySqlConnectionStringBuilder(cs);
            output.WriteLine(
                $"Conexão: Server={b.Server}:{b.Port} Database={b.Database} " +
                $"SshHost={config["Database:Ssh:Host"] ?? "(não configurado)"}");
        }
        catch
        {
            output.WriteLine("Conexão: (não foi possível interpretar a connection string)");
        }
    }

    private async Task BuscarCandidatosPorTrechoAsync(AppDbContext db, string trecho)
    {
        var like = $"%{trecho.ToLowerInvariant()}%";
        var candidatos = await (
            from pf in db.Pessoafisica.IgnoreQueryFilters()
            join p in db.Pessoa.IgnoreQueryFilters() on pf.IdPessoa equals p.IdPessoa
            where (pf.Email != null && EF.Functions.Like(pf.Email.ToLower(), like))
                  || (p.Nome != null && EF.Functions.Like(p.Nome.ToLower(), like))
                  || (p.CPFCNPJ != null && p.CPFCNPJ.Contains(trecho))
            select new { pf.IdPessoa, p.Nome, pf.Email, p.CPFCNPJ }
        ).Take(20).ToListAsync();

        _output.WriteLine($"======== busca «{trecho}» (até 20) ========");
        if (candidatos.Count == 0)
            _output.WriteLine("(nenhum registro)");
        else
            foreach (var c in candidatos)
                _output.WriteLine($"  IdPessoa={c.IdPessoa} email={c.Email} cpf={c.CPFCNPJ} nome={c.Nome}");
        _output.WriteLine(string.Empty);
    }

    private async Task DumpVinculosEElegibilidadeAsync(AppDbContext db, uint idPessoa, DateOnly hoje)
    {
        var vinculos = await db.PessoaVinculo.IgnoreQueryFilters()
            .AsNoTracking()
            .Where(v => v.IdPessoa == idPessoa)
            .ToListAsync();

        foreach (var v in vinculos.OrderBy(v => v.IdCondominio).ThenBy(v => v.IdUnidade))
        {
            var ativo = PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje);
            _output.WriteLine(
                $"  vinc={v.IdVinculo} condo={v.IdCondominio} unidade={v.IdUnidade} " +
                $"papel={v.CodigoPapelVinculo} rel={v.IdPessoaRelacionada} ativo={ativo}");
        }

        foreach (var g in vinculos.Where(v => v.IdCondominio is uint).GroupBy(v => v.IdCondominio!.Value))
        {
            var idCondominio = g.Key;
            _output.WriteLine($"  -- MinhasUnidades (simulado) condo={idCondominio} --");

            var vinculosAtivosCondominio = await db.PessoaVinculo.IgnoreQueryFilters()
                .AsNoTracking()
                .Where(v => v.IdPessoa == idPessoa
                            && v.IdCondominio == idCondominio
                            && v.DataInicio != null
                            && v.DataInicio <= hoje
                            && (v.DataFim == null || v.DataFim >= hoje))
                .ToListAsync();

            var idsPj = FinanceiroUnidadeElegibilidade.IdsPessoaJuridicaRepresentadas(vinculosAtivosCondominio);
            var proprietariosPj = idsPj.Count == 0
                ? new List<Domain.Entities.PessoaVinculo>()
                : await db.PessoaVinculo.IgnoreQueryFilters()
                    .AsNoTracking()
                    .Where(v => idsPj.Contains(v.IdPessoa!.Value)
                                && v.IdCondominio == idCondominio
                                && v.IdUnidade != null
                                && v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario
                                && v.DataInicio != null
                                && v.DataInicio <= hoje
                                && (v.DataFim == null || v.DataFim >= hoje))
                    .ToListAsync();

            var unidadesMorador = await (
                from v in db.PessoaVinculo.IgnoreQueryFilters()
                where v.IdPessoa == idPessoa
                      && v.IdUnidade != null
                      && v.IdCondominio == idCondominio
                      && v.DataInicio != null
                      && v.DataInicio <= hoje
                      && (v.DataFim == null || v.DataFim >= hoje)
                select v.IdUnidade!.Value
            ).Distinct().OrderBy(x => x).ToListAsync();

            foreach (var idUnidade in unidadesMorador)
            {
                var pode = FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
                    idUnidade, vinculosAtivosCondominio, proprietariosPj);
                _output.WriteLine($"    unidade {idUnidade} => podeVerFinanceiroUnidade={pode}");
            }
        }
    }
}