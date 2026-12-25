using AppCondominium.Application.Interfaces;
using AppCondominium.Infrastructure;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AppCondominium.API.Tests;

[Trait("Category", "RdsIntegration")]
public class UnidadeConsultaIntegrationTests
{
    private static bool Habilitado =>
        string.Equals(Environment.GetEnvironmentVariable("APP_INTEGRATION_RDS"), "1", StringComparison.Ordinal);

    [Fact]
    public async Task Unidade_GetPaged_e_GetById_materializam_sem_erro()
    {
        if (!Habilitado)
        {
            Assert.True(true, "Ignorado: defina APP_INTEGRATION_RDS=1.");
            return;
        }

        var root = RdsIntegrationTests.CriarServicos();
        await using var scope = root.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var tenant = scope.ServiceProvider.GetRequiredService<ICondominioContext>();
        var repo = scope.ServiceProvider.GetRequiredService<UnidadeRepository>();

        var idCondominio = await db.Unidade.IgnoreQueryFilters().AsNoTracking()
            .Where(u => u.IdCondominio != null)
            .Select(u => u.IdCondominio!.Value)
            .FirstOrDefaultAsync();
        Assert.NotEqual((uint)0, idCondominio);

        tenant.SetCondominio(idCondominio);

        var page = await repo.GetPagedAsync(1, 10, filter: null);
        Assert.NotNull(page.Items);

        if (page.Items.Count > 0)
        {
            var id = page.Items[0].IdUnidade;
            Assert.NotNull(id);
            var one = await repo.GetConsultaByIdAsync(id);
            Assert.NotNull(one);
            Assert.Equal(id, one.IdUnidade);
        }
    }
}