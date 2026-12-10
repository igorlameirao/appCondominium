namespace AppCondominium.Application.Sync;

public interface IAppSyncSignalService
{
    /// <summary>Incremento atômico na mesma unidade de trabalho EF (SaveChanges do chamador).</summary>
    Task<ulong> IncrementarRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default);

  /// <summary>Leitura da revisão atual (0 se ausente).</summary>
    Task<ulong> ObterRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default);
}