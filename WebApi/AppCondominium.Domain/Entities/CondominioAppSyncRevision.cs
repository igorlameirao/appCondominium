namespace AppCondominium.Domain.Entities;

/// <summary>Revisão incremental de sincronização por condomínio e módulo (FCM data-only).</summary>
public class CondominioAppSyncRevision
{
    public uint IdCondominio { get; set; }
    public string CodigoModulo { get; set; } = string.Empty;
    public ulong Revision { get; set; }
    public DateTime DataHoraAtualizacaoUtc { get; set; }
}