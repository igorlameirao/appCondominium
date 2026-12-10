namespace AppCondominium.Application.Sync;

/// <summary>Pessoas que possuem ao menos um banner visível no condomínio (regra de segmentação morador).</summary>
public interface IBannerAppSyncAudienceResolver
{
    Task<HashSet<uint>> ResolverPessoasElegiveisAsync(uint idCondominio, CancellationToken ct = default);
}