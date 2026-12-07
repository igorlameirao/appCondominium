using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

/// <summary>Compara vínculos brutos (combo chamado) com listagem ocupante-proprietário — só diagnóstico local.</summary>
public static class ChamadoSolicitanteComparacaoDiagnose
{
    private static readonly uint[] PapeisOcupante =
    [
        PapelVinculoCodigos.Proprietario,
        PapelVinculoCodigos.Morador,
        PapelVinculoCodigos.Locatario,
        PapelVinculoCodigos.DependenteUnidade
    ];

    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hoje = DateOnly.FromDateTime(DateTime.UtcNow);

        var tenant = db.CurrentTenantId;
        if (tenant == 0)
        {
            tenant = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
                .Where(v => v.IdCondominio != null)
                .Select(v => v.IdCondominio!.Value)
                .FirstOrDefaultAsync(ct);
        }

        logger.LogInformation("Tenant diagnóstico: {Tenant}", tenant);
        if (tenant == 0)
        {
            logger.LogWarning("Nenhum vínculo encontrado no banco.");
            return 0;
        }

        var vinculos = await (
            from v in db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            where v.IdCondominio == tenant
            join p in db.Pessoa.IgnoreQueryFilters().AsNoTracking() on v.IdPessoa equals p.IdPessoa
            join papel in db.PapelVinculo.AsNoTracking() on v.CodigoPapelVinculo equals papel.CodigoPapelVinculo into pj
            from papel in pj.DefaultIfEmpty()
            join u in db.Unidade.IgnoreQueryFilters().AsNoTracking() on v.IdUnidade equals u.IdUnidade into uj
            from u in uj.DefaultIfEmpty()
            join b in db.Bloco.IgnoreQueryFilters().AsNoTracking() on u.IdBloco equals b.IdBloco into bj
            from b in bj.DefaultIfEmpty()
            orderby v.IdVinculo
            select new
            {
                v.IdVinculo,
                v.IdPessoa,
                Nome = p.Nome ?? "",
                Papel = papel != null ? papel.Descricao : v.CodigoPapelVinculo.ToString(),
                v.CodigoPapelVinculo,
                v.IdUnidade,
                Unidade = u != null
                    ? (b != null ? $"{b.Descricao} — {u.Numero}" : $"Unidade {u.Numero}")
                    : "",
                v.DataInicio,
                v.DataFim,
            }).ToListAsync(ct);

        var vigente = vinculos.Where(v =>
            v.DataInicio <= hoje && (v.DataFim == null || v.DataFim >= hoje)).ToList();

        var idsPessoaOcupante = vigente
            .Where(v => v.IdUnidade != null && v.CodigoPapelVinculo != null
                && PapeisOcupante.Contains(v.CodigoPapelVinculo!.Value))
            .Select(v => v.IdPessoa!.Value)
            .Distinct()
            .OrderBy(x => x)
            .ToList();

        logger.LogInformation("--- Vínculos vigentes no tenant: {N} (total cadastrados: {T}) ---", vigente.Count, vinculos.Count);
        foreach (var v in vigente)
        {
            var ocupante = v.IdUnidade != null && v.CodigoPapelVinculo != null
                && PapeisOcupante.Contains(v.CodigoPapelVinculo.Value);
            var pessoaNaListaOcupante = v.IdPessoa != null && idsPessoaOcupante.Contains(v.IdPessoa.Value);
            logger.LogInformation(
                "Vinculo={IdV} Pessoa={IdP} Nome={Nome} Papel={Papel} Unidade={Un} | Combo(paged)=SIM | ListaOcupante(linha)={Linha} papelOcupante={Ocp}",
                v.IdVinculo, v.IdPessoa, v.Nome, v.Papel, string.IsNullOrEmpty(v.Unidade) ? "—" : v.Unidade,
                pessoaNaListaOcupante ? "SIM(agregada)" : "NAO",
                ocupante ? "SIM" : "NAO");
        }

        logger.LogInformation("--- Pessoas na listagem Ocupantes e Proprietários (agregadas, ~{N} linhas) ---", idsPessoaOcupante.Count);
        foreach (var id in idsPessoaOcupante)
        {
            var nome = vinculos.First(x => x.IdPessoa == id).Nome;
            var vincs = vigente.Where(x => x.IdPessoa == id).ToList();
            var morador = vincs.Any(x => x.CodigoPapelVinculo == PapelVinculoCodigos.Morador && x.IdUnidade != null);
            logger.LogInformation(
                "Pessoa={Id} Nome={Nome} moradorAtivo(vigente papel Morador+unidade)={Mor} vínculos vigentes={Qtd}",
                id, nome, morador ? "SIM" : "NAO", vincs.Count);
            foreach (var vv in vincs)
            {
                logger.LogInformation("    -> Vinculo={IdV} {Papel} {Un}", vv.IdVinculo, vv.Papel, vv.Unidade);
            }
        }

        var pessoasSoCombo = vigente
            .Where(v => v.IdPessoa != null && !idsPessoaOcupante.Contains(v.IdPessoa.Value))
            .Select(v => v.IdPessoa!.Value)
            .Distinct()
            .ToList();
        if (pessoasSoCombo.Count > 0)
        {
            logger.LogInformation("--- Pessoas só na combo (vínculo vigente fora do agregado ocupante) ---");
            foreach (var id in pessoasSoCombo)
            {
                var nome = vigente.First(x => x.IdPessoa == id).Nome;
                foreach (var vv in vigente.Where(x => x.IdPessoa == id))
                    logger.LogInformation("Pessoa={Id} Nome={Nome} Vinculo={IdV} {Papel}", id, nome, vv.IdVinculo, vv.Papel);
            }
        }

        return 0;
    }
}