using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Repositories.Generated;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AppCondominium.API.Tests;

/// <summary>
/// Garante que aumentar QuantidadeVagas da unidade não falha por entidade Unidade já rastreada na validação de vínculo
/// (cenário homologação: condomínio com capacidade geral 1 e política Bloquear; unidade 1 → 2 vagas).
/// </summary>
public sealed class UnidadeUpdateQuantidadeVagasTests
{
    [Fact]
    public async Task Update_aumenta_quantidade_vagas_sem_conflito_de_tracking()
    {
        const uint tenant = 1;
        const uint idUnidade = 2;

        await using var db = CriarDb(tenant);
        db.Condominio.Add(new Condominio
        {
            IdCondominio = tenant,
            Nome = "Condomínio teste",
            QuantidadeVagas = 1,
            ModoControleLimiteVagas = (byte)ModoControleLimiteVagasCodigo.Bloquear,
        });
        db.Unidade.Add(new Unidade
        {
            IdUnidade = idUnidade,
            IdCondominio = tenant,
            Numero = 101,
            QuantidadeVagas = 1,
        });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var repo = new UnidadeRepository(db, new TenantFixoUnidade(tenant));
        var entity = await db.Unidade.AsNoTracking().FirstAsync(u => u.IdUnidade == idUnidade);
        entity.QuantidadeVagas = 2;

        await repo.UpdateAsync(entity);

        var salva = await db.Unidade.AsNoTracking().FirstAsync(u => u.IdUnidade == idUnidade);
        Assert.Equal(2, salva.QuantidadeVagas);
    }

    private static AppDbContext CriarDb(uint tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppDbContext(options, new TenantFixoUnidade(tenant));
    }

    private sealed class TenantFixoUnidade(uint id) : ICondominioContext
    {
        public uint? IdCondominio { get; private set; } = id;

        public void SetCondominio(uint idCondominio) => IdCondominio = idCondominio;

        public void Clear() => IdCondominio = null;

        public uint RequireTenantId() => IdCondominio ?? throw new InvalidOperationException("Tenant não definido.");
    }
}