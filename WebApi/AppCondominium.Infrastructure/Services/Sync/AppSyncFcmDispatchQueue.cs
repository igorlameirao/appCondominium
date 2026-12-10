using System.Threading.Channels;
using AppCondominium.Application.Sync;

namespace AppCondominium.Infrastructure.Services.Sync;

public sealed record AppSyncFcmWorkItem(
    uint IdCondominio,
    string CodigoTipo,
    string Modulo,
    ulong Revision,
    IReadOnlyList<uint> IdPessoas);

/// <summary>
/// Fila em memória para despacho FCM silencioso. Não persiste eventos: queda do processo pode perder
/// trabalhos ainda não enviados. Recuperação via revisão na API, worker de manutenção de banners e
/// contingência de 15 minutos no app (Home ativa).
/// </summary>
public sealed class AppSyncFcmDispatchQueue
{
    private readonly Channel<AppSyncFcmWorkItem> _canal =
        Channel.CreateUnbounded<AppSyncFcmWorkItem>(new UnboundedChannelOptions { SingleReader = true });

    public ValueTask EnfileirarAsync(AppSyncFcmWorkItem item, CancellationToken ct = default) =>
        _canal.Writer.WriteAsync(item, ct);

    public IAsyncEnumerable<AppSyncFcmWorkItem> LerAsync(CancellationToken ct) =>
        _canal.Reader.ReadAllAsync(ct);
}