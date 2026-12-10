using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Application.Sync;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Infrastructure.Services.Banner;
using AppCondominium.Infrastructure.Services.Sync;
using AppCondominium.Infrastructure.Storage;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class AppBannerSyncTests
{
    [Fact]
    public async Task IncrementarRevision_e_atomico_por_modulo()
    {
        await using var env = await Ambiente.CriarAsync();
        var sinal = new AppSyncSignalService(env.Db);

        var r1 = await sinal.IncrementarRevisionAsync(1, AppSyncModulos.Banners, CancellationToken.None);
        await env.Db.SaveChangesAsync();

        var r2 = await sinal.IncrementarRevisionAsync(1, AppSyncModulos.Banners, CancellationToken.None);
        await env.Db.SaveChangesAsync();

        Assert.Equal(1ul, r1);
        Assert.Equal(2ul, r2);
        Assert.Equal(2ul, await sinal.ObterRevisionAsync(1, AppSyncModulos.Banners, CancellationToken.None));
    }

    [Fact]
    public async Task ListarAtivos_retorna_revision_consistente_apos_alteracao()
    {
        await using var env = await Ambiente.CriarAsync();
        var svc = Ambiente.CriarServico(env);
        var banner = Ambiente.BannerVigente(1, 1);
        env.Db.AppBanner.Add(banner);
        await env.Db.SaveChangesAsync();

        var antes = await svc.ListarAtivosMoradorAsync(1, 1, null, null, CancellationToken.None);
        Assert.Equal(0ul, antes.Revision);

        await svc.ReordenarAsync(1, 1, [new AppBannerOrdenacaoItem { IdBanner = 1, OrdemPrioridade = 1 }], CancellationToken.None);

        var depois = await svc.ListarAtivosMoradorAsync(1, 1, null, null, CancellationToken.None);
        Assert.True(depois.Revision >= 1ul);
        Assert.Equal(antes.Itens.Count, depois.Itens.Count);
    }

    [Fact]
    public async Task Notificar_une_elegiveis_antes_e_depois()
    {
        var sinal = new AppSyncSignalFake(5);
        var audience = new BannerAudienceFake([2u, 3u]);
        var fila = new AppSyncFcmDispatchQueue();
        var disp = new AppSyncFcmDispatcher(fila);
        var orch = new BannerAppSyncOrchestrator(sinal, audience, disp);

        var antes = new HashSet<uint> { 1, 2 };
        await orch.NotificarPosCommitAsync(1, antes, CancellationToken.None);

        Assert.Equal([1u, 2u, 3u], antes.OrderBy(x => x).ToArray());
    }

    [Fact]
    public async Task Despachante_enfileira_sem_preferencia_de_notificacao()
    {
        var fila = new AppSyncFcmDispatchQueue();
        var disp = new AppSyncFcmDispatcher(fila);
        var capturado = new TaskCompletionSource<AppSyncFcmWorkItem>();
        _ = Task.Run(async () =>
        {
            await foreach (var item in fila.LerAsync(CancellationToken.None))
            {
                capturado.TrySetResult(item);
                break;
            }
        });

        await disp.EnfileirarBannersAtualizadosAsync(1, 3, [10u, 20u], CancellationToken.None);
        var item = await capturado.Task.WaitAsync(TimeSpan.FromSeconds(2));
        Assert.Equal(AppSyncEventos.BannersAtualizados, item.CodigoTipo);
        Assert.Equal(3ul, item.Revision);
        Assert.Equal(2, item.IdPessoas.Count);
    }

    private static class Ambiente
    {
        public static async Task<Ctx> CriarAsync()
        {
            var conexao = new SqliteConnection("Data Source=:memory:");
            await conexao.OpenAsync();
            var tenant = new TenantMutavel(1);
            var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options;
            var db = new AppDbContext(options, tenant);
            await db.Database.EnsureCreatedAsync();
            db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "A" });
            db.Pessoa.Add(new Pessoa { IdPessoa = 1, Nome = "U" });
            await db.SaveChangesAsync();
            return new Ctx(conexao, tenant, db);
        }

        public static AppBannerService CriarServico(Ctx env)
        {
            var storage = new ArquivoStorage(new MemoriaStorage());
            var keys = new StorageObjectKeyBuilder(new StorageOptions { EnvironmentPrefix = "dev", Sistema = "app-condominium" });
            var dispatcher = new BannerNotificacaoDispatcher(
                env.Db, env.Tenant, new PreferenciaNotificacaoService(env.Db), storage,
                new FcmNoOp(), NullLogger<BannerNotificacaoDispatcher>.Instance);
            var sinal = new AppSyncSignalService(env.Db);
            var audience = new BannerAppSyncAudienceResolver(env.Db);
            var fila = new AppSyncFcmDispatchQueue();
            var fcmDisp = new AppSyncFcmDispatcher(fila);
            var sync = new BannerAppSyncOrchestrator(sinal, audience, fcmDisp);
            return new AppBannerService(env.Db, keys, storage, dispatcher, sync, sinal, NullLogger<AppBannerService>.Instance);
        }

        public static AppBanner BannerVigente(uint condo, uint id) => new()
        {
            IdBanner = id,
            IdCondominio = condo,
            Situacao = AppBannerSituacao.Vigente,
            Formato = AppBannerFormato.ModeloPronto,
            Titulo = "T",
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddHours(-1),
            DataFim = DateTime.UtcNow.AddDays(7),
            IdPessoaCriador = 1,
            DataHoraCriacao = DateTime.UtcNow,
            SegmentacaoAtiva = false,
        };
    }

    private sealed class Ctx(SqliteConnection conexao, TenantMutavel tenant, AppDbContext db) : IAsyncDisposable
    {
        public TenantMutavel Tenant { get; } = tenant;
        public AppDbContext Db { get; } = db;

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            await conexao.DisposeAsync();
        }
    }

    private sealed class AppSyncSignalFake(ulong revision) : IAppSyncSignalService
    {
        public Task<ulong> IncrementarRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default) =>
            Task.FromResult(revision);

        public Task<ulong> ObterRevisionAsync(uint idCondominio, string codigoModulo, CancellationToken ct = default) =>
            Task.FromResult(revision);
    }

    private sealed class BannerAudienceFake(HashSet<uint> elegiveisDepois) : IBannerAppSyncAudienceResolver
    {
        public Task<HashSet<uint>> ResolverPessoasElegiveisAsync(uint idCondominio, CancellationToken ct = default) =>
            Task.FromResult(new HashSet<uint>(elegiveisDepois));
    }

    private sealed class FcmNoOp : IFcmMessagingClient
    {
        public bool Disponivel => false;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            Task.FromResult(new FcmSendResult(false, null, false, "test"));
    }

    private sealed class MemoriaStorage : IObjectStorage
    {
        public IEnumerable<string> Chaves => [];
        public Task DeleteAsync(string key, CancellationToken ct = default) => Task.CompletedTask;
        public Task<ObjetoArmazenado?> OpenAsync(string key, CancellationToken ct = default) =>
            Task.FromResult<ObjetoArmazenado?>(null);
        public Task PutAsync(string key, Stream content, string contentType, CancellationToken ct = default) => Task.CompletedTask;
        public Task<IReadOnlyList<string>> ListKeysAsync(string prefix, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<string>>([]);
    }

    private sealed class TenantMutavel : ICondominioContext
    {
        private uint _id;
        public TenantMutavel(uint id) => _id = id;
        public uint? IdCondominio => _id;
        public void SetCondominio(uint idCondominio) => _id = idCondominio;
        public void Clear() => _id = 0;
        public uint RequireTenantId() => _id;
    }
}