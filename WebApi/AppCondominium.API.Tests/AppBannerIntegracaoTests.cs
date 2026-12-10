using AppCondominium.Application.Banners;
using AppCondominium.Application.Sync;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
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

public sealed class AppBannerIntegracaoTests
{
    [Fact]
    public async Task ListarAsync_isola_por_condominio()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        env.Db.AppBanner.AddRange(BannerAgendado(1, 10, "A"), BannerAgendado(2, 20, "B"));
        await env.Db.SaveChangesAsync();

        var svc = CriarServico(env);
        var c1 = await svc.ListarAsync(1, new AppBannerListarFiltro(), CancellationToken.None);
        Assert.Single(c1.Itens);
        Assert.Equal("A", c1.Itens[0].Titulo);
    }

    [Fact]
    public async Task ExcluirDefinitivo_anula_IdBannerOrigem_e_remove_na_mesma_transacao()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var origem = BannerAgendado(1, 1, "Origem");
        var filho = BannerAgendado(1, 2, "Filho");
        filho.IdBannerOrigem = 1;
        env.Db.AppBanner.AddRange(origem, filho);
        await env.Db.SaveChangesAsync();

        var svc = CriarServico(env);
        await svc.ExcluirDefinitivoAsync(1, 1, CancellationToken.None);

        Assert.Null(await env.Db.AppBanner.FindAsync(1u));
        var atualizado = await env.Db.AppBanner.FindAsync(2u);
        Assert.NotNull(atualizado);
        Assert.Null(atualizado!.IdBannerOrigem);
    }

    [Fact]
    public async Task CriarAsync_rejeita_onze_aventos_sobrepostos()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var inicio = new DateTime(2026, 7, 1, 0, 0, 0, DateTimeKind.Utc);
        for (uint i = 1; i <= 10; i++)
        {
            var b = BannerAgendado(1, i, $"B{i}");
            b.Situacao = AppBannerSituacao.Vigente;
            b.DataInicio = inicio;
            b.DataFim = inicio.AddDays(30);
            env.Db.AppBanner.Add(b);
        }
        await env.Db.SaveChangesAsync();

        var svc = CriarServico(env);
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Extra",
            Formato = AppBannerFormato.ModeloPronto,
            CodigoCategoria = 1,
            DataInicio = inicio.AddDays(1),
            DataFim = inicio.AddDays(5),
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
        };

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.CriarAsync(1, 1, req, CancellationToken.None));
    }

    [Fact]
    public async Task Notificacao_email_nao_duplica_chave_idempotencia()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        env.Db.EmailQueues.Add(new EmailQueue
        {
            Destinatario = "a@exemplo.test",
            Assunto = "X",
            Corpo = "Y",
            ChaveIdempotencia = "BANNER|5|E|9",
            Status = EmailQueueStatus.Pendente,
            DataCriacao = DateTime.UtcNow,
        });
        await env.Db.SaveChangesAsync();

        var antes = await env.Db.EmailQueues.CountAsync();
        var banner = BannerAgendado(1, 5, "N");
        banner.NotificarEmail = true;
        banner.SegmentacaoAtiva = false;
        env.Db.AppBanner.Add(banner);
        env.Db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 9, Email = "a@exemplo.test" });
        env.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdCondominio = 1,
            IdPessoa = 9,
            CodigoPapelVinculo = 1,
            DataInicio = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)),
        });
        await env.Db.SaveChangesAsync();

        var storage = new ArquivoStorage(new MemoriaStorage());
        var dispatcher = new BannerNotificacaoDispatcher(
            env.Db, env.Tenant, new PreferenciaNotificacaoService(env.Db), storage,
            new FcmNoOp(), NullLogger<BannerNotificacaoDispatcher>.Instance);
        await dispatcher.DispararPrimeiraVigenciaAsync(banner, CancellationToken.None);

        var depois = await env.Db.EmailQueues.CountAsync();
        Assert.Equal(antes, depois);
    }

    [Fact]
    public async Task CriarAsync_rejeita_termino_anterior_ou_igual_inicio()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var svc = CriarServico(env);
        var inicio = DateTime.UtcNow;
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Datas",
            Formato = AppBannerFormato.ModeloPronto,
            CodigoCategoria = 1,
            DataInicio = inicio,
            DataFim = inicio.AddMinutes(-5),
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
        };
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.CriarAsync(1, 1, req, CancellationToken.None));
    }

    [Fact]
    public async Task Atualizar_vigente_nao_reenfileira_email_nem_reseta_idempotencia()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var banner = BannerAgendado(1, 5, "Original");
        banner.Situacao = AppBannerSituacao.Vigente;
        banner.DataInicio = DateTime.UtcNow.AddHours(-1);
        banner.NotificarEmail = true;
        banner.SegmentacaoAtiva = false;
        banner.PrimeiraVigenciaNotificacaoEm = DateTime.UtcNow.AddMinutes(-10);
        env.Db.AppBanner.Add(banner);
        env.Db.Pessoafisica.Add(new Pessoafisica { IdPessoa = 9, Email = "morador@test" });
        env.Db.PessoaVinculo.Add(new PessoaVinculo
        {
            IdCondominio = 1,
            IdPessoa = 9,
            CodigoPapelVinculo = 1,
            DataInicio = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)),
        });
        env.Db.EmailQueues.Add(new EmailQueue
        {
            Destinatario = "morador@test",
            Assunto = "Legado",
            Corpo = "corpo",
            ChaveIdempotencia = "BANNER|5|E|9",
            Status = EmailQueueStatus.Enviado,
            DataCriacao = DateTime.UtcNow,
        });
        await env.Db.SaveChangesAsync();

        var svc = CriarServico(env);
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Editado",
            Subtitulo = "Novo",
            Formato = AppBannerFormato.ModeloPronto,
            CodigoCategoria = 1,
            DataInicio = banner.DataInicio,
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
            DescricaoCompleta =
                "Com distribuição de brindes, o Papai Noel chegará as 12h de <strong><em>Helicóptero</em></strong>",
        };
        await svc.AtualizarAsync(1, 5, 1, req, CancellationToken.None);

        Assert.Equal(1, await env.Db.EmailQueues.CountAsync());
        var atualizado = await env.Db.AppBanner.FindAsync(5u);
        Assert.NotNull(atualizado);
        Assert.NotNull(atualizado!.PrimeiraVigenciaNotificacaoEm);
        Assert.Contains("Helicóptero", atualizado.DescricaoCompleta!, StringComparison.Ordinal);
        Assert.DoesNotContain("Comção", atualizado.DescricaoCompleta!, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CriarVigente_com_outro_existente_promove_ordem_01()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var existente = BannerAgendado(1, 1, "Antigo");
        existente.Situacao = AppBannerSituacao.Vigente;
        existente.OrdemPrioridade = 1;
        existente.DataInicio = DateTime.UtcNow.AddDays(-1);
        env.Db.AppBanner.Add(existente);
        await env.Db.SaveChangesAsync();

        var svc = CriarServico(env);
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Novo",
            Formato = AppBannerFormato.ModeloPronto,
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow,
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
        };
        var criado = await svc.CriarAsync(1, 1, req, CancellationToken.None);

        Assert.Equal(1, criado.OrdemPrioridade);
        var antigo = await env.Db.AppBanner.FindAsync(1u);
        Assert.NotNull(antigo);
        Assert.Equal(2, antigo!.OrdemPrioridade);
    }

    [Fact]
    public async Task Promover_staging_copia_stream_nao_seekable_como_no_GET_S3()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var storage = new S3SimuladoNaoSeekableNaLeitura();
        var arquivos = new ArquivoStorage(storage);
        var chaves = new StorageObjectKeyBuilder(new StorageOptions { EnvironmentPrefix = "dev", Sistema = "app-condominium" });
        var sessao = Guid.NewGuid();
        var staging = chaves.BannerUploadStaging(1, sessao, "lateral");
        await arquivos.SalvarSubstituindoAsync(staging, new MemoryStream([1, 2, 3, 4, 5]), "image/png", CancellationToken.None);

        var svc = CriarServico(env, arquivos, chaves);
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Stream",
            Formato = AppBannerFormato.FotoPersonalizada,
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddDays(1),
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
            UploadSessaoGuid = sessao,
        };
        await svc.CriarAsync(1, 1, req, CancellationToken.None);

        var salvo = await env.Db.AppBanner.SingleAsync();
        Assert.False(string.IsNullOrEmpty(salvo.ChaveImagemLateral));
        var lido = await arquivos.AbrirAsync(salvo.ChaveImagemLateral!, CancellationToken.None);
        Assert.NotNull(lido);
        await using (lido!.Conteudo)
        using (var ms = new MemoryStream())
        {
            await lido.Conteudo.CopyToAsync(ms);
            Assert.Equal(5, ms.Length);
        }
    }

    [Fact]
    public async Task Promover_staging_substitui_chaves_e_remove_staging()
    {
        await using var env = await CriarAmbienteSqliteAsync();
        var memoria = new MemoriaStorage();
        var arquivos = new ArquivoStorage(memoria);
        var chaves = new StorageObjectKeyBuilder(new StorageOptions { EnvironmentPrefix = "dev", Sistema = "app-condominium" });
        var sessao = Guid.NewGuid();
        var staging = chaves.BannerUploadStaging(1, sessao, "lateral");
        await arquivos.SalvarSubstituindoAsync(staging, new MemoryStream([1, 2, 3]), "image/png", CancellationToken.None);

        var svc = CriarServico(env, arquivos, chaves);
        var req = new AppBannerSalvarRequest
        {
            Titulo = "Img",
            Formato = AppBannerFormato.FotoPersonalizada,
            CodigoCategoria = 1,
            DataInicio = DateTime.UtcNow.AddDays(1),
            SegmentacaoAtiva = false,
            PublicoAlvoPapeisJson = "[]",
            PublicoAlvoPerfisJson = "[]",
            UploadSessaoGuid = sessao,
        };
        await svc.CriarAsync(1, 1, req, CancellationToken.None);

        var salvo = await env.Db.AppBanner.SingleAsync();
        Assert.False(string.IsNullOrEmpty(salvo.ChaveImagemLateral));
        Assert.DoesNotContain("_upload", salvo.ChaveImagemLateral!, StringComparison.Ordinal);
        Assert.False(await arquivos.ExisteAsync(staging, CancellationToken.None));
    }

    [Fact]
    public void Chaves_banner_staging_e_publicadas_respeitam_tenant()
    {
        var chaves = new StorageObjectKeyBuilder(new StorageOptions { EnvironmentPrefix = "dev", Sistema = "app-condominium" });
        var g = Guid.NewGuid();
        Assert.Contains("/condominios/3/", chaves.BannerUploadStaging(3, g, "lateral"));
        Assert.Contains("/condominios/3/", chaves.BannerLateral(3, 9, g));
        Assert.DoesNotContain("/condominios/4/", chaves.BannerLateral(3, 9, g));
    }

    private static AppBannerService CriarServico(
        AmbienteSqlite env,
        IArquivoStorage? arquivos = null,
        StorageObjectKeyBuilder? chaves = null)
    {
        var storage = arquivos ?? new ArquivoStorage(new MemoriaStorage());
        var keys = chaves ?? new StorageObjectKeyBuilder(new StorageOptions { EnvironmentPrefix = "dev", Sistema = "app-condominium" });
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

    private static AppBanner BannerAgendado(uint condo, uint id, string titulo) => new()
    {
        IdBanner = id,
        IdCondominio = condo,
        Situacao = AppBannerSituacao.Agendado,
        Formato = AppBannerFormato.ModeloPronto,
        Titulo = titulo,
        CodigoCategoria = 1,
        DataInicio = DateTime.UtcNow.AddDays(2),
        DataFim = DateTime.UtcNow.AddDays(9),
        IdPessoaCriador = 1,
        DataHoraCriacao = DateTime.UtcNow,
        SegmentacaoAtiva = false,
    };

    private static async Task<AmbienteSqlite> CriarAmbienteSqliteAsync()
    {
        var conexao = new SqliteConnection("Data Source=:memory:");
        await conexao.OpenAsync();
        var tenant = new TenantMutavel(1);
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(conexao).Options;
        var db = new AppDbContext(options, tenant);
        await db.Database.EnsureCreatedAsync();
        db.Condominio.Add(new Condominio { IdCondominio = 1, Nome = "A" });
        db.Condominio.Add(new Condominio { IdCondominio = 2, Nome = "B" });
        db.Pessoa.Add(new Pessoa { IdPessoa = 1, Nome = "Admin" });
        await db.SaveChangesAsync();
        return new AmbienteSqlite(conexao, tenant, db);
    }

    private sealed class AmbienteSqlite : IAsyncDisposable
    {
        private readonly SqliteConnection _conexao;
        public TenantMutavel Tenant { get; }
        public AppDbContext Db { get; }

        public AmbienteSqlite(SqliteConnection conexao, TenantMutavel tenant, AppDbContext db)
        {
            _conexao = conexao;
            Tenant = tenant;
            Db = db;
        }

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            await _conexao.DisposeAsync();
        }
    }

    private sealed class FcmNoOp : IFcmMessagingClient
    {
        public bool Disponivel => false;
        public Task<FcmSendResult> EnviarEncomendaAsync(FcmEncomendaNotificationRequest request, CancellationToken ct = default) =>
            Task.FromResult(new FcmSendResult(false, null, false, "test"));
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

    private sealed class S3SimuladoNaoSeekableNaLeitura : IObjectStorage
    {
        private readonly MemoriaStorage _inner = new();

        public IEnumerable<string> Chaves => _inner.Chaves;
        public Task PutAsync(string key, Stream content, string contentType, CancellationToken ct = default) =>
            _inner.PutAsync(key, content, contentType, ct);
        public Task DeleteAsync(string key, CancellationToken ct = default) => _inner.DeleteAsync(key, ct);
        public Task<IReadOnlyList<string>> ListKeysAsync(string prefix, CancellationToken ct = default) =>
            _inner.ListKeysAsync(prefix, ct);

        public async Task<ObjetoArmazenado?> OpenAsync(string key, CancellationToken ct = default)
        {
            var obj = await _inner.OpenAsync(key, ct);
            if (obj is null) return null;
            using var ms = new MemoryStream();
            await obj.Conteudo.CopyToAsync(ms, ct);
            await obj.Conteudo.DisposeAsync();
            return new ObjetoArmazenado(new NonSeekableReadStream(ms.ToArray()), obj.ContentType);
        }

        private sealed class NonSeekableReadStream(byte[] data) : Stream
        {
            private int _pos;
            public override bool CanSeek => false;
            public override bool CanRead => true;
            public override bool CanWrite => false;
            public override long Length => throw new NotSupportedException();
            public override long Position { get => _pos; set => throw new NotSupportedException(); }
            public override void Flush() { }
            public override int Read(byte[] buffer, int offset, int count)
            {
                var n = Math.Min(count, data.Length - _pos);
                if (n <= 0) return 0;
                Buffer.BlockCopy(data, _pos, buffer, offset, n);
                _pos += n;
                return n;
            }
            public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
            public override void SetLength(long value) => throw new NotSupportedException();
            public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        }
    }

    private sealed class MemoriaStorage : IObjectStorage
    {
        private readonly Dictionary<string, (byte[] Bytes, string Tipo)> _itens = new(StringComparer.Ordinal);
        public IEnumerable<string> Chaves => _itens.Keys;

        public async Task PutAsync(string key, Stream content, string contentType, CancellationToken ct = default)
        {
            using var ms = new MemoryStream();
            await content.CopyToAsync(ms, ct);
            _itens[key] = (ms.ToArray(), contentType);
        }

        public Task<ObjetoArmazenado?> OpenAsync(string key, CancellationToken ct = default)
        {
            if (!_itens.TryGetValue(key, out var item))
                return Task.FromResult<ObjetoArmazenado?>(null);
            return Task.FromResult<ObjetoArmazenado?>(new ObjetoArmazenado(new MemoryStream(item.Bytes), item.Tipo));
        }

        public Task DeleteAsync(string key, CancellationToken ct = default)
        {
            _itens.Remove(key);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<string>> ListKeysAsync(string prefix, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<string>>(_itens.Keys.Where(k => k.StartsWith(prefix, StringComparison.Ordinal)).ToList());
    }
}