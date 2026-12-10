using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Persistence;

internal static class EfTransacaoCompativel
{
    public static async Task ExecutarAsync(DbContext db, Func<Task> acao, CancellationToken ct = default)
    {
        await ExecutarAsync(db, async () =>
        {
            await acao();
            return 0;
        }, ct);
    }

    public static async Task<T> ExecutarAsync<T>(DbContext db, Func<Task<T>> acao, CancellationToken ct = default)
    {
        if (!db.Database.IsRelational())
            return await acao();

        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            try
            {
                var resultado = await acao();
                await tx.CommitAsync(ct);
                return resultado;
            }
            catch
            {
                await tx.RollbackAsync(ct);
                throw;
            }
        });
    }
}