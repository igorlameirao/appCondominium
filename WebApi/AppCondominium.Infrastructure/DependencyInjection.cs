using Amazon;
using Amazon.S3;
using AppCondominium.Application.Convites;
using AppCondominium.Application.RecuperacaoSenha;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Infrastructure.Background;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using AppCondominium.Application.Banners;
using AppCondominium.Infrastructure.Services.Banner;
using AppCondominium.Infrastructure.Services.Chamado;
using AppCondominium.Application.Sync;
using AppCondominium.Infrastructure.Services.Sync;
using AppCondominium.Infrastructure.Firebase;
using AppCondominium.Infrastructure.Services.Email;
using AppCondominium.Infrastructure.Storage;
using AppCondominium.Application.Meteorologia;
using AppCondominium.Infrastructure.Services.Meteorologia;
using AppCondominium.Infrastructure.Services.Veiculos;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MySqlConnector;

using PasswordHasherService = AppCondominium.Infrastructure.Services.PasswordHasher;

namespace AppCondominium.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<ICondominioContext, CondominioContext>();
        services.AddScoped<IAuditoriaContexto, NullAuditoriaContexto>();
        services.AddScoped<IAuditoriaCaptura, AuditoriaCaptura>();
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<IAuditoriaConsultaService, AuditoriaConsultaService>();
        services.AddScoped<AuditoriaChangeProcessor>();
        services.AddScoped<ITenantAccessService, TenantAccessService>();
        services.AddScoped<IUsuarioIdentificacaoService, UsuarioIdentificacaoService>();
        services.AddScoped<IPermissionResolver, PermissionResolver>();
        services.AddScoped<IPessoaCadastroService, PessoaCadastroService>();
        services.AddScoped<IPessoaVinculoService, PessoaVinculoService>();
        services.AddScoped<IFornecedorCadastroService, FornecedorCadastroService>();
        services.AddScoped<IPessoaConsultaService, PessoaConsultaService>();
        services.AddScoped<IColaboradorService, ColaboradorService>();
        services.AddScoped<IPessoaContextoInclusaoService, PessoaContextoInclusaoService>();
        services.AddScoped<IPessoaFotoPerfilService, PessoaFotoPerfilService>();
        services.AddScoped<Repositories.FuncaoColaboradorRepository>();
        services.AddScoped<IFornecedorConsultaService, FornecedorConsultaService>();
        services.AddHttpClient();
        services.AddMemoryCache();
        services.Configure<MetNorwayOptions>(config.GetSection(MetNorwayOptions.SectionName));
        services.AddHttpClient("MetNorway", (sp, client) =>
        {
            var ua = sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<MetNorwayOptions>>().Value.UserAgent;
            client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", ua);
            client.DefaultRequestHeaders.TryAddWithoutValidation("Accept", "application/json");
        });
        services.AddScoped<OpenMeteoGeocodingClient>();
        services.AddScoped<MetNorwayLocationForecastClient>();
        services.AddScoped<IPrevisaoTempoService, PrevisaoTempoService>();
        services.AddScoped<CnpjService>();
        services.AddScoped<BancoCodigoService>();
        services.AddScoped<IPessoaEnderecoService, PessoaEnderecoService>();
        services.AddScoped<IPreferenciaNotificacaoService, PreferenciaNotificacaoService>();
        services.AddScoped<INotificacaoEncomendaDelegadoService, NotificacaoEncomendaDelegadoService>();
        services.AddScoped<IEncomendaService, EncomendaService>();
        services.AddScoped<IEncomendaPassaporteService, EncomendaPassaporteService>();
        services.AddScoped<IEncomendaNotificacaoService, EncomendaNotificacaoService>();
        services.AddScoped<IEncomendaNotificacaoPushService, EncomendaNotificacaoPushService>();
        services.AddScoped<ChamadoAcessoService>();
        services.AddScoped<IChamadoAcessoService>(sp => sp.GetRequiredService<ChamadoAcessoService>());
        services.AddScoped<ChamadoPublicacaoService>();
        services.AddScoped<IChamadoService, ChamadoService>();
        services.AddScoped<IChamadoNotificacaoEntregaService, ChamadoNotificacaoEntregaService>();
        services.AddScoped<IEmailEnvioPreValidador, ChamadoEmailEnvioPreValidador>();
        services.AddScoped<IEmailEnvioPreValidador, BannerEmailEnvioPreValidador>();
        services.AddScoped<IAppBannerService, AppBannerService>();
        services.AddScoped<VeiculoFabricanteService>();
        services.AddScoped<VeiculoModeloService>();
        services.AddScoped<IVeiculoCadastroService, VeiculoCadastroService>();
        services.AddScoped<IVagaService, VagaService>();
        services.AddScoped<IVeiculoConfigService, VeiculoConfigService>();
        services.AddScoped<IVeiculoAcessoService, VeiculoAcessoService>();
        services.AddScoped<IVeiculoMoradorService, VeiculoMoradorService>();
        services.AddScoped<IVeiculoCatalogoLookupService, VeiculoCatalogoLookupService>();
        services.AddScoped<BannerNotificacaoDispatcher>();
        services.AddScoped<IAppSyncSignalService, AppSyncSignalService>();
        services.AddScoped<IBannerAppSyncAudienceResolver, BannerAppSyncAudienceResolver>();
        services.AddScoped<BannerAppSyncOrchestrator>();
        services.AddSingleton<AppSyncFcmDispatchQueue>();
        services.AddSingleton<IAppSyncFcmDispatcher, AppSyncFcmDispatcher>();
        services.AddHostedService<AppSyncFcmDispatchHostedService>();
        services.AddSingleton<ChamadoImagemProcessador>();
        services.AddScoped<ChamadoPublicacaoLimpezaService>();
        services.AddScoped<IPessoaDispositivoPushService, PessoaDispositivoPushService>();
        services.Configure<FirebaseFcmOptions>(config.GetSection(FirebaseFcmOptions.SectionName));
        services.AddSingleton<FirebaseFcmAppFactory>();
        if (config.GetSection(FirebaseFcmOptions.SectionName).GetValue<bool>("Enabled"))
            services.AddSingleton<IFcmMessagingClient, FcmMessagingClient>();
        else
            services.AddSingleton<IFcmMessagingClient, NoOpFcmMessagingClient>();
        services.AddScoped<IConviteAcessoService, ConviteAcessoService>();
        services.AddScoped<IPasswordRecoveryService, PasswordRecoveryService>();
        services.Configure<ConviteOptions>(config.GetSection(ConviteOptions.SectionName));
        services.Configure<PasswordRecoveryOptions>(config.GetSection(PasswordRecoveryOptions.SectionName));
        services.Configure<SmtpOptions>(config.GetSection(SmtpOptions.SectionName));
        ConfigureSmtpDataProtection(services, config);
        services.AddSingleton<ISmtpSecretProtector, SmtpSecretProtector>();
        services.AddSingleton<IPassaporteCredencialProtector, PassaporteCredencialProtector>();
        services.AddSingleton<IEmailQueuePump, EmailQueuePump>();
        services.AddSingleton<IChamadoNotificacaoProcessamentoAgendador, ChamadoNotificacaoProcessamentoAgendador>();
        services.AddSingleton<SmtpEmailProvider>();
        services.AddSingleton<IEmailProviderFactory, EmailProviderFactory>();
        services.AddScoped<IConfiguracaoEmailService, ConfiguracaoEmailService>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddScoped<IEmailQueueConsultaService, EmailQueueConsultaService>();
        services.AddScoped<IEmailSender, QueuedEmailSenderAdapter>();
        services.AddHostedService<EmailQueueWorker>();
        services.AddHostedService<ChamadoManutencaoWorker>();
        services.AddHostedService<AppBannerManutencaoWorker>();
        services.AddHostedService<ConviteEmailDispatcherHostedService>();
        services.AddSingleton<IPasswordHasher, PasswordHasherService>();
        services.AddSingleton<PessoafisicaSenhaInterceptor>();
        services.AddScoped<ArquivoCleanupInterceptor>();
        services.Configure<FaceRecognitionOptions>(config.GetSection(FaceRecognitionOptions.SectionName));
        services.AddSingleton<IFaceEmbeddingGenerator, FaceInsightOnnxGenerator>();
        services.AddScoped<IFaceEmbeddingSync, FaceEmbeddingSync>();
        RegistrarArmazenamento(services, config);

        var connectionString = config.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");

        var (tunnel, csb) = SshMySqlTunnel.ResolveConnection(config, connectionString);
        if (tunnel != null)
        {
            services.AddSingleton(tunnel);
            connectionString = csb.ConnectionString;
        }

        // Evita ServerVersion.AutoDetect: abre uma conexão extra em cada arranque e agravava "Too many connections" no MySQL/RDS.
        var versionString = config["Database:MySqlServerVersion"] ?? "8.0.36-mysql";
        var serverVersion = ServerVersion.Parse(versionString);

        var maxPool = config.GetValue<int?>("Database:MaxPoolSize");
        if (maxPool is > 0 && connectionString.IndexOf("Maximum Pool Size", StringComparison.OrdinalIgnoreCase) < 0)
        {
            connectionString = $"{connectionString.TrimEnd(';', ' ')};Maximum Pool Size={maxPool.Value}";
        }

        services.AddDbContext<AppDbContext>((sp, options) =>
        {
            options.AddInterceptors(
                sp.GetRequiredService<PessoafisicaSenhaInterceptor>(),
                sp.GetRequiredService<ArquivoCleanupInterceptor>());
            options.UseMySql(connectionString, serverVersion, mySql =>
            {
                mySql.EnableRetryOnFailure(
                    maxRetryCount: 5,
                    maxRetryDelay: TimeSpan.FromSeconds(30),
                    errorNumbersToAdd: Array.Empty<int>());
            });
        });

        RegisterGeneratedRepositories(services);
        return services;
    }

    private static void ConfigureSmtpDataProtection(IServiceCollection services, IConfiguration config)
    {
        var builder = services.AddDataProtection()
            .SetApplicationName("AppCondominium");

        var keysDirectory = config["DataProtection:KeysDirectory"]?.Trim();
        if (!string.IsNullOrEmpty(keysDirectory))
        {
            Directory.CreateDirectory(keysDirectory);
            builder.PersistKeysToFileSystem(new DirectoryInfo(keysDirectory));
        }
    }

    private static void RegistrarArmazenamento(IServiceCollection services, IConfiguration config)
    {
        var options = new StorageOptions();
        config.GetSection(StorageOptions.SectionName).Bind(options);
        if (string.IsNullOrWhiteSpace(options.EnvironmentPrefix))
            options.EnvironmentPrefix = "dev";
        if (string.IsNullOrWhiteSpace(options.Sistema))
            options.Sistema = "app-condominium";
        if (string.IsNullOrWhiteSpace(options.Region))
            options.Region = "us-east-1";

        services.AddSingleton(options);
        services.AddSingleton<StorageObjectKeyBuilder>();
        services.AddSingleton<IAmazonS3>(_ =>
        {
            var s3 = new AmazonS3Config();
            if (!string.IsNullOrWhiteSpace(options.ServiceUrl))
            {
                s3.ServiceURL = options.ServiceUrl;
                s3.ForcePathStyle = true;
                s3.AuthenticationRegion = options.Region;
            }
            else
            {
                s3.RegionEndpoint = RegionEndpoint.GetBySystemName(options.Region);
            }

            if (!string.IsNullOrWhiteSpace(options.AccessKey) && !string.IsNullOrWhiteSpace(options.SecretKey))
                return new AmazonS3Client(options.AccessKey, options.SecretKey, s3);
            return new AmazonS3Client(s3);
        });
        services.AddSingleton<IObjectStorage, S3ObjectStorage>();
        services.AddSingleton<IArquivoStorage, ArquivoStorage>();
    }

    static partial void RegisterGeneratedRepositories(IServiceCollection services);
}
