using AppCondominium.Application.Interfaces;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Tools;

internal static class VeiculoModuloProbe
{
    public static async Task<int> RunAsync(IServiceProvider services, ILogger logger, CancellationToken ct)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var tenant = scope.ServiceProvider.GetRequiredService<ICondominioContext>();
        var cadastro = scope.ServiceProvider.GetRequiredService<IVeiculoCadastroService>();
        var vagas = scope.ServiceProvider.GetRequiredService<IVagaService>();
        var acesso = scope.ServiceProvider.GetRequiredService<IVeiculoAcessoService>();

        var idCondominio = await db.Veiculo.IgnoreQueryFilters().AsNoTracking()
            .Select(v => v.IdCondominio)
            .FirstOrDefaultAsync(ct);
        if (idCondominio == 0)
            idCondominio = await db.Condominio.IgnoreQueryFilters().AsNoTracking()
                .Select(c => c.IdCondominio!.Value)
                .FirstOrDefaultAsync(ct);
        tenant.SetCondominio(idCondominio);
        logger.LogInformation("Tenant={Tenant}", idCondominio);

        try
        {
            var veiculos = await cadastro.ListarAsync(1, 10, ativo: null, idUnidade: null, placa: null, ct);
            logger.LogInformation("Veiculo Listar: total={Total}, itens={Itens}", veiculos.TotalCount, veiculos.Items.Count);
            if (veiculos.Items.Count > 0)
            {
                var det = await cadastro.ObterAsync(veiculos.Items[0].IdVeiculo, ct);
                logger.LogInformation("Veiculo Obter: id={Id}", det?.IdVeiculo);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Falha Veiculo Listar/Obter");
            return 1;
        }

        try
        {
            var vagaPage = await vagas.ListarAsync(1, 10, null, null, null, ct);
            logger.LogInformation("Vaga Listar: total={Total}", vagaPage.TotalCount);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Falha Vaga Listar");
            return 1;
        }

        try
        {
            var hist = await acesso.ListarHistoricoAsync(1, 10, null, null, null, null, null, ct);
            logger.LogInformation("Historico: total={Total}", hist.TotalCount);
            var presentes = await acesso.ListarPresentesAsync(ct);
            logger.LogInformation("Presentes: count={Count}", presentes.Count);
            var painel = await acesso.ObterPainelAsync(ct);
            logger.LogInformation("Painel: presentes={P}, cap={C}", painel.PresentesTotal, painel.CapacidadeGeral);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Falha Acesso/Historico/Painel");
            return 1;
        }

        return 0;
    }
}