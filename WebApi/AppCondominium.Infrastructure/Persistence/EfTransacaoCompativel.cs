using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Persistence;

internal static class EfTransacaoCompativel
{
    public static async Task ExecutarAsync(DbContext db, Func<Task> acao, CancellationToken ct = default)
    {
        if (!db.Database.IsRelational())
        {
            await acao();
            return;
        }

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            try
            {
                await acao();
                await tx.CommitAsync(ct);
            }
            catch
            {
                await tx.RollbackAsync(ct);
                throw;
            }
        });
    }
}