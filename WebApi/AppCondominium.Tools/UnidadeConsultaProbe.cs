using AppCondominium.Application.Interfaces;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

internal static class UnidadeConsultaProbe
{
    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var tenant = scope.ServiceProvider.GetRequiredService<ICondominioContext>();
        var repo = scope.ServiceProvider.GetRequiredService<UnidadeRepository>();

        var idCondominio = await db.Unidade.IgnoreQueryFilters().AsNoTracking()
            .Where(u => u.IdCondominio != null)
            .Select(u => u.IdCondominio!.Value)
            .FirstOrDefaultAsync(ct);
        if (idCondominio == 0)
        {
            logger.LogWarning("Nenhuma unidade no banco.");
            return 0;
        }

        tenant.SetCondominio(idCondominio);
        var page = await repo.GetPagedAsync(1, 10, filter: null, ct);
        logger.LogInformation(
            "GET paginado OK: condominio={Condominio}, total={Total}, itens={Itens}",
            idCondominio, page.TotalCount, page.Items.Count);

        if (page.Items.Count == 0)
            return 0;

        var id = page.Items[0].IdUnidade;
        var one = await repo.GetConsultaByIdAsync(id, ct);
        logger.LogInformation(
            "GET por id OK: id={Id}, vagas={Vagas}, bloco={Bloco}, tipo={Tipo}, hidro={Hidro}",
            one?.IdUnidade,
            one?.QuantidadeVagas?.ToString() ?? "NULL",
            one?.BlocoDescricao ?? "—",
            one?.TipoUnidadeDescricao ?? "—",
            one?.HidrometroIdentificacao ?? "—");
        return 0;
    }
}