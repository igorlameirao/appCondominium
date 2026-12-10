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

public sealed class AppBannerDefinirSituacaoTests
{
    [Fact]
    public async Task Agendado_pode_ser_desativado_sem_virar_arquivado()
    {
        await using var env = await Ambiente.CriarAsync();
        env.Db.AppBanner.Add(new AppBanner
        {
            IdBanner = 5,
            IdCondominio = 1,
            Situacao = AppBannerSituacao.Agendado,
            Formato = AppBannerFormato.ModeloPronto,
            Titulo = "Agendado",
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddDays(2),
            DataFim = DateTime.UtcNow.AddDays(9),
            IdPessoaCriador = 1,
            DataHoraCriacao = DateTime.UtcNow,
            SegmentacaoAtiva = false,
            OrdemPrioridade = 2,
        });
        await env.Db.SaveChangesAsync();

        var svc = Ambiente.CriarServico(env);
        await svc.DefinirSituacaoAsync(1, 5, 1, AppBannerSituacao.Inativo, CancellationToken.None);

        var row = await env.Db.AppBanner.AsNoTracking().SingleAsync(b => b.IdBanner == 5);
        Assert.Equal(AppBannerSituacao.Inativo, row.Situacao);
        Assert.Equal(DateTime.UtcNow.AddDays(2).Date, row.DataInicio.Date);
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