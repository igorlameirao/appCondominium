using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Auditing;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Persistence;

public partial class AppDbContext
{
    private readonly IAuditoriaCaptura? _auditoriaCaptura;
    private readonly IAuditoriaContexto? _auditoriaContexto;
    private readonly AuditoriaChangeProcessor _auditoriaProcessor = new();
    private List<(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry Ent, EntityState Estado)>? _estadosRetry;

    public AppDbContext(
        DbContextOptions<AppDbContext> options,
        ICondominioContext tenantContext,
        IAuditoriaCaptura auditoriaCaptura,
        IAuditoriaContexto auditoriaContexto) : base(options)
    {
        _tenantContext = tenantContext;
        _auditoriaCaptura = auditoriaCaptura;
        _auditoriaContexto = auditoriaContexto;
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        return SaveChangesAsync(acceptAllChangesOnSuccess).GetAwaiter().GetResult();
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        if (_auditoriaCaptura is not { Habilitada: true } || _auditoriaContexto == null || _auditoriaCaptura.GravandoLogs)
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);

        RejeitarMutacaoAuditoriaLog();

        if (Database.CurrentTransaction != null || !Database.IsRelational())
            return await PersistirComAuditoriaAsync(acceptAllChangesOnSuccess, cancellationToken);

        var strategy = Database.CreateExecutionStrategy();
        const int maxTentativas = 5;
        Exception? ultima = null;
        for (var tentativa = 1; tentativa <= maxTentativas; tentativa++)
        {
            try
            {
                return await strategy.ExecuteAsync(async () =>
                {
                    DesanexarLogsAuditoria();
                    if (_estadosRetry != null)
                        RestaurarEstados(_estadosRetry);
                    await using var tx = await Database.BeginTransactionAsync(cancellationToken);
                    try
                    {
                        var n = await PersistirComAuditoriaAsync(acceptAllChangesOnSuccess: false, cancellationToken);
                        await DispararAntesDoCommitAsync();
                        await tx.CommitAsync(cancellationToken);
                        if (acceptAllChangesOnSuccess)
                            ChangeTracker.AcceptAllChanges();
                        return n;
                    }
                    catch
                    {
                        try { await tx.RollbackAsync(cancellationToken); } catch { /* a próxima tentativa reabre a transação */ }
                        if (_estadosRetry != null)
                            RestaurarEstados(_estadosRetry);
                        DesanexarLogsAuditoria();
                        throw;
                    }
                });
            }
            catch (Exception ex)
            {
                ultima = ex;
                if (_estadosRetry != null)
                    RestaurarEstados(_estadosRetry);
                DesanexarLogsAuditoria();
                if (tentativa >= maxTentativas || !EhFalhaTransiente(ex))
                    throw;
                await Task.Delay(TimeSpan.FromMilliseconds(50 * tentativa), cancellationToken);
            }
        }

        throw ultima ?? new InvalidOperationException("Falha ao persistir auditoria.");
    }

    internal async Task<int> PersistirComAuditoriaNaTransacaoAtualAsync(CancellationToken ct)
        => await PersistirComAuditoriaAsync(acceptAllChangesOnSuccess: false, ct);

    private async Task<int> PersistirComAuditoriaAsync(bool acceptAllChangesOnSuccess, CancellationToken ct)
    {
        RejeitarMutacaoAuditoriaLog();

        var addedAntes = ChangeTracker.Entries()
            .Where(e => e.State == EntityState.Added)
            .ToList();

        var rascunhos = await _auditoriaProcessor.CapturarAsync(this, _auditoriaContexto!, _auditoriaCaptura!, ct);
        var estadosAntes = ChangeTracker.Entries()
            .Where(e => e.Metadata.ClrType != typeof(AuditoriaLog))
            .Select(e => (Ent: e, Estado: e.State))
            .ToList();
        _estadosRetry = estadosAntes;
        int resultado;
        try
        {
            resultado = await base.SaveChangesAsync(acceptAllChangesOnSuccess: false, ct);
        }
        catch
        {
            RestaurarEstados(estadosAntes);
            throw;
        }

        if (rascunhos.Count == 0)
        {
            if (acceptAllChangesOnSuccess)
                ChangeTracker.AcceptAllChanges();
            _auditoriaCaptura!.LimparAcoes();
            return resultado;
        }

        _auditoriaProcessor.CompletarChavesTemporarias(this, rascunhos, addedAntes);
        AplicarAntiDuplicidadeAposChaves(rascunhos);
        _auditoriaProcessor.ExigirEntidadeIdsDefinitivos(rascunhos, addedAntes);

        if (AuditoriaTestHooks.AntesDeGravarLog != null)
            await AuditoriaTestHooks.AntesDeGravarLog();

        // AcceptAllChanges preserva PK gerada; marcar Unchanged antes disso reverte Id temporário no MySQL.
        ChangeTracker.AcceptAllChanges();

        foreach (var log in rascunhos)
            AuditoriaLog.Add(log);

        _auditoriaCaptura!.GravandoLogs = true;
        try
        {
            await base.SaveChangesAsync(false, ct);
        }
        catch
        {
            RestaurarEstados(estadosAntes);
            DesanexarLogsAuditoria();
            throw;
        }
        finally
        {
            _auditoriaCaptura.GravandoLogs = false;
            _auditoriaCaptura.LimparAcoes();
        }

        if (acceptAllChangesOnSuccess)
            ChangeTracker.AcceptAllChanges();

        return resultado;
    }

    private void AplicarAntiDuplicidadeAposChaves(List<AuditoriaLog> logs)
    {
        if (_auditoriaCaptura == null)
            return;
        foreach (var acao in _auditoriaCaptura.AcoesPendentes)
        {
            logs.RemoveAll(l =>
                l.TipoOperacao != Domain.Enums.TipoOperacaoAuditoria.AcaoNegocio
                && l.Entidade == acao.Entidade
                && l.EntidadeId == acao.EntidadeId);
        }
    }

    private void RejeitarMutacaoAuditoriaLog()
    {
        var ilegal = ChangeTracker.Entries<AuditoriaLog>()
            .Any(e => e.State is EntityState.Modified or EntityState.Deleted);
        if (ilegal)
            throw new InvalidOperationException("AuditoriaLog é imutável.");
    }

    private static void RestaurarEstados(List<(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry Ent, EntityState Estado)> estados)
    {
        foreach (var item in estados)
        {
            if (item.Ent.State == EntityState.Detached && item.Estado != EntityState.Deleted)
                continue;
            item.Ent.State = item.Estado;
        }
    }

    private void DesanexarLogsAuditoria()
    {
        foreach (var entry in ChangeTracker.Entries<AuditoriaLog>().ToList())
            entry.State = EntityState.Detached;
    }

    private static async Task DispararAntesDoCommitAsync()
    {
        if (AuditoriaTestHooks.AntesDoCommit != null)
            await AuditoriaTestHooks.AntesDoCommit();

        if (AuditoriaTestHooks.FalhasCommitRestantes > 0)
        {
            AuditoriaTestHooks.FalhasCommitRestantes--;
            throw new AuditoriaFalhaCommitSimuladaException();
        }
    }

    private static bool EhFalhaTransiente(Exception ex)
    {
        if (ex is AuditoriaFalhaCommitSimuladaException)
            return true;
        if (ex is TimeoutException)
            return true;
        var nome = ex.GetType().Name;
        if (nome.Contains("MySqlException", StringComparison.Ordinal))
        {
            var number = ex.GetType().GetProperty("Number")?.GetValue(ex) as int? ?? 0;
            return number is 1205 or 1213 or 2006 or 2013;
        }
        return ex.InnerException != null && EhFalhaTransiente(ex.InnerException);
    }
}
