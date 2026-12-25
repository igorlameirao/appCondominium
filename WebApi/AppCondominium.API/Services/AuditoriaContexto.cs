using System.Security.Claims;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Enums;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace AppCondominium.API.Services;

/// <summary>
/// Origem Web/App vem do cabeçalho declarado pelo cliente após JWT válido; não comprova o canal.
/// </summary>
public sealed class AuditoriaContexto : IAuditoriaContexto
{
    public const string HeaderOrigem = "X-Origem-Cliente";

    private readonly IHttpContextAccessor _http;
    private readonly ICondominioContext _tenant;
    private readonly IServiceProvider _services;
    private readonly IConfiguration _config;
    private bool _resolvido;

    public AuditoriaContexto(
        IHttpContextAccessor http,
        ICondominioContext tenant,
        IServiceProvider services,
        IConfiguration config)
    {
        _http = http;
        _tenant = tenant;
        _services = services;
        _config = config;
    }

    public bool TemHttpContext => _http.HttpContext != null;
    public uint? IdPessoa { get; private set; }
    public uint? IdCondominio { get; private set; }
    public uint? IdPerfil { get; private set; }
    public uint? IdVinculo { get; private set; }
    public OrigemOperacaoAuditoria Origem { get; private set; } = OrigemOperacaoAuditoria.ProcessoInterno;
    public string? Ip { get; private set; }

    public async Task ResolverAsync(CancellationToken ct = default)
    {
        if (_resolvido)
            return;
        _resolvido = true;

        var http = _http.HttpContext;
        if (http == null)
        {
            Origem = OrigemOperacaoAuditoria.ProcessoInterno;
            return;
        }

        Ip = AuditoriaIpResolver.Resolver(http.Connection.RemoteIpAddress, http.Connection.RemoteIpAddress, _config);
        IdCondominio = _tenant.IdCondominio;

        var user = http.User;
        if (user.Identity?.IsAuthenticated == true
            && uint.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var idPessoa))
        {
            IdPessoa = idPessoa;
            Origem = ResolverOrigemDeclarada(http);
            IdPerfil = await ResolverPerfilAsync(user, idPessoa, ct);
            IdVinculo = await ResolverVinculoAsync(http, idPessoa, ct);
        }
        else
        {
            Origem = OrigemOperacaoAuditoria.Api;
        }
    }

    private static OrigemOperacaoAuditoria ResolverOrigemDeclarada(HttpContext http)
    {
        var declarado = http.Request.Headers[HeaderOrigem].FirstOrDefault()?.Trim();
        if (string.Equals(declarado, "App", StringComparison.Ordinal))
            return OrigemOperacaoAuditoria.App;
        if (string.Equals(declarado, "Web", StringComparison.Ordinal))
            return OrigemOperacaoAuditoria.Web;
        return OrigemOperacaoAuditoria.Web;
    }

    private async Task<uint?> ResolverPerfilAsync(ClaimsPrincipal user, uint idPessoa, CancellationToken ct)
    {
        if (IdCondominio is not uint idCondominio)
            return null;

        var tenantAccess = _services.GetRequiredService<ITenantAccessService>();
        if (uint.TryParse(user.FindFirstValue("idPerfil"), out var claimPerfil) && claimPerfil > 0
            && await tenantAccess.UsuarioTemPerfilAsync(idPessoa, idCondominio, claimPerfil, ct))
            return claimPerfil;

        var permissions = _services.GetRequiredService<IPermissionResolver>();
        var snapshot = await permissions.SnapshotAsync(idPessoa, idCondominio, ct);
        return snapshot.IdPerfil;
    }

    private async Task<uint?> ResolverVinculoAsync(HttpContext http, uint idPessoa, CancellationToken ct)
    {
        if (IdCondominio is not uint idCondominio)
            return null;

        var db = _services.GetRequiredService<AppDbContext>();

        if (uint.TryParse(http.Request.Headers["X-Id-Vinculo"].FirstOrDefault(), out var informado) && informado > 0)
        {
            var hoje = PessoaVinculoAtivo.HojeUtc();
            var ok = await db.PessoaVinculo.AsNoTracking().AnyAsync(v =>
                v.IdVinculo == informado
                && v.IdPessoa == idPessoa
                && v.IdCondominio == idCondominio
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje), ct);
            return ok ? informado : null;
        }

        var hojeUtc = PessoaVinculoAtivo.HojeUtc();
        var ativos = await db.PessoaVinculo.AsNoTracking()
            .Where(v => v.IdPessoa == idPessoa
                        && v.IdCondominio == idCondominio
                        && v.DataInicio != null
                        && v.DataInicio <= hojeUtc
                        && (v.DataFim == null || v.DataFim >= hojeUtc)
                        && v.IdVinculo != null)
            .Select(v => v.IdVinculo!.Value)
            .Distinct()
            .ToListAsync(ct);

        return ativos.Count == 1 ? ativos[0] : null;
    }
}
