using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Enums;

namespace AppCondominium.Infrastructure.Auditing;

public sealed class NullAuditoriaContexto : IAuditoriaContexto
{
    public bool TemHttpContext => false;
    public uint? IdPessoa => null;
    public uint? IdCondominio => null;
    public uint? IdPerfil => null;
    public uint? IdVinculo => null;
    public OrigemOperacaoAuditoria Origem => OrigemOperacaoAuditoria.ProcessoInterno;
    public string? Ip => null;
    public Task ResolverAsync(CancellationToken ct = default) => Task.CompletedTask;
}
