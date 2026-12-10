using AppCondominium.Application.Sync;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Sync;

public sealed class AppSyncSignalService(AppDbContext db) : IAppSyncSignalService
{
    public async Task<ulong> IncrementarRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default)
    {
        var modulo = NormalizarModulo(codigoModulo);
        var row = await db.CondominioAppSyncRevision
            .FirstOrDefaultAsync(x => x.IdCondominio == idCondominio && x.CodigoModulo == modulo, ct);
        if (row is null)
        {
            row = new CondominioAppSyncRevision
            {
                IdCondominio = idCondominio,
                CodigoModulo = modulo,
                Revision = 1,
                DataHoraAtualizacaoUtc = DateTime.UtcNow,
            };
            db.CondominioAppSyncRevision.Add(row);
        }
        else
        {
            row.Revision++;
            row.DataHoraAtualizacaoUtc = DateTime.UtcNow;
        }

        return row.Revision;
    }

    public async Task<ulong> ObterRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default)
    {
        var modulo = NormalizarModulo(codigoModulo);
        return await db.CondominioAppSyncRevision.AsNoTracking()
            .Where(x => x.IdCondominio == idCondominio && x.CodigoModulo == modulo)
            .Select(x => x.Revision)
            .FirstOrDefaultAsync(ct);
    }

    private static string NormalizarModulo(string codigoModulo)
    {
        var m = (codigoModulo ?? string.Empty).Trim().ToLowerInvariant();
        if (m.Length is 0 or > 40)
            throw new ArgumentException("Código de módulo de sync inválido.", nameof(codigoModulo));
        return m;
    }
}