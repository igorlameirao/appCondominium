using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Persistence;

public partial class AppDbContext
{
    private readonly ICondominioContext? _tenantContext;

    /// <summary>Tenant ativo usado pelos global query filters. 0 = nenhum registro de tenant.</summary>
    public uint CurrentTenantId => _tenantContext?.IdCondominio ?? 0;

    public AppDbContext(DbContextOptions<AppDbContext> options, ICondominioContext tenantContext) : base(options)
    {
        _tenantContext = tenantContext;
    }

    public DbSet<AuditoriaLog> AuditoriaLog { get; set; } = null!;

    public DbSet<Pessoa> Pessoa { get; set; } = null!;
    public DbSet<PerfilAcesso> PerfilAcesso { get; set; } = null!;
    public DbSet<PermissionKey> PermissionKey { get; set; } = null!;
    public DbSet<PerfilPermissao> PerfilPermissao { get; set; } = null!;
    public DbSet<PessoaPermissaoExcecao> PessoaPermissaoExcecao { get; set; } = null!;
    public DbSet<PessoaEndereco> PessoaEndereco { get; set; } = null!;
    public DbSet<ConviteAcesso> ConviteAcesso { get; set; } = null!;
    public DbSet<ConfiguracaoEmail> ConfiguracoesEmail { get; set; } = null!;
    public DbSet<EmailQueue> EmailQueues { get; set; } = null!;
    public DbSet<RecuperacaoSenhaToken> RecuperacaoSenhaToken { get; set; } = null!;
    public DbSet<FuncaoColaborador> FuncaoColaborador { get; set; } = null!;
    public DbSet<Colaborador> Colaborador { get; set; } = null!;
    public DbSet<PessoaPreferenciaNotificacao> PessoaPreferenciaNotificacao { get; set; } = null!;
    public DbSet<EncomendaSequenciaCodigo> EncomendaSequenciaCodigo { get; set; } = null!;
    public DbSet<EncomendaEvento> EncomendaEvento { get; set; } = null!;
    public DbSet<EncomendaAutorizacaoRetirada> EncomendaAutorizacaoRetirada { get; set; } = null!;
    public DbSet<EncomendaPassaporteRetirada> EncomendaPassaporteRetirada { get; set; } = null!;
    public DbSet<EncomendaPassaporteItem> EncomendaPassaporteItem { get; set; } = null!;
    public DbSet<EncomendaPassaporteValidacaoSessao> EncomendaPassaporteValidacaoSessao { get; set; } = null!;
    public DbSet<EncomendaNotificacaoEmail> EncomendaNotificacaoEmail { get; set; } = null!;
    public DbSet<PessoaDispositivoPush> PessoaDispositivoPush { get; set; } = null!;
    public DbSet<EncomendaNotificacaoPush> EncomendaNotificacaoPush { get; set; } = null!;
    public DbSet<EncomendaNotificacaoPushDispositivo> EncomendaNotificacaoPushDispositivo { get; set; } = null!;
    public DbSet<PessoaNotificacaoEncomendaDelegado> PessoaNotificacaoEncomendaDelegado { get; set; } = null!;
    public DbSet<EncomendaNotificacaoEmailDestinatario> EncomendaNotificacaoEmailDestinatario { get; set; } = null!;
    public DbSet<EncomendaNotificacaoPushDestinatario> EncomendaNotificacaoPushDestinatario { get; set; } = null!;
    public DbSet<CategoriaChamado> CategoriaChamado { get; set; } = null!;
    public DbSet<Chamado> Chamado { get; set; } = null!;
    public DbSet<ChamadoHistorico> ChamadoHistorico { get; set; } = null!;
    public DbSet<ArquivoArmazenado> ArquivoArmazenado { get; set; } = null!;
    public DbSet<ChamadoHistoricoArquivo> ChamadoHistoricoArquivo { get; set; } = null!;
    public DbSet<ChamadoSeguidor> ChamadoSeguidor { get; set; } = null!;
    public DbSet<ChamadoNotificacaoDestinatario> ChamadoNotificacaoDestinatario { get; set; } = null!;
    public DbSet<ChamadoNotificacaoEntrega> ChamadoNotificacaoEntrega { get; set; } = null!;
    public DbSet<AppBanner> AppBanner { get; set; } = null!;
    public DbSet<CondominioAppSyncRevision> CondominioAppSyncRevision { get; set; } = null!;
    public DbSet<VeiculoTipo> VeiculoTipo { get; set; } = null!;
    public DbSet<VeiculoFabricante> VeiculoFabricante { get; set; } = null!;
    public DbSet<VeiculoModelo> VeiculoModelo { get; set; } = null!;
    public DbSet<Veiculo> Veiculo { get; set; } = null!;
    public DbSet<Vaga> Vaga { get; set; } = null!;
    public DbSet<VeiculoMovimentacao> VeiculoMovimentacao { get; set; } = null!;
    public DbSet<VeiculoMovimentacaoHistorico> VeiculoMovimentacaoHistorico { get; set; } = null!;

    partial void ConfigureEntityKeys(ModelBuilder modelBuilder);
    partial void ConfigureTenantQueryFilters(ModelBuilder modelBuilder);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Pessoa>().HasKey(p => p.IdPessoa);
        modelBuilder.Entity<Pessoa>().HasQueryFilter(p =>
            Set<PessoaVinculo>().Any(v => v.IdPessoa == p.IdPessoa && v.IdCondominio == CurrentTenantId
                && v.DataInicio <= DateOnly.FromDateTime(DateTime.UtcNow)
                && (v.DataFim == null || v.DataFim >= DateOnly.FromDateTime(DateTime.UtcNow)))
            || Set<Fornecedor>().Any(f => f.IdPessoa == p.IdPessoa && f.IdCondominio == CurrentTenantId));

        modelBuilder.Entity<Pessoafisica>().ToTable("pessoafisica");
        modelBuilder.Entity<Pessoafisica>().Property(p => p.Email).HasColumnName("email");

        modelBuilder.Entity<PessoaEndereco>().ToTable("PessoaEndereco");
        modelBuilder.Entity<PessoaEndereco>().HasKey(pe => new { pe.IdPessoa, pe.IdEndereco });
        modelBuilder.Entity<PessoaEndereco>().HasQueryFilter(pe =>
            Set<PessoaVinculo>().Any(v => v.IdPessoa == pe.IdPessoa
                && v.IdCondominio == CurrentTenantId
                && v.DataInicio <= DateOnly.FromDateTime(DateTime.UtcNow)
                && (v.DataFim == null || v.DataFim >= DateOnly.FromDateTime(DateTime.UtcNow)))
            || Set<Fornecedor>().Any(f => f.IdPessoa == pe.IdPessoa && f.IdCondominio == CurrentTenantId));

        modelBuilder.Entity<PerfilAcesso>().HasKey(p => p.IdPerfil);
        modelBuilder.Entity<PermissionKey>().HasKey(p => p.IdPermissionKey);
        modelBuilder.Entity<PermissionKey>().HasIndex(p => p.Chave).IsUnique();
        modelBuilder.Entity<PerfilPermissao>().HasKey(p => new { p.IdPerfil, p.IdPermissionKey });
        modelBuilder.Entity<PessoaPermissaoExcecao>().HasKey(p => new { p.IdPessoa, p.IdCondominio, p.IdPermissionKey });
        modelBuilder.Entity<PessoaPermissaoExcecao>().HasQueryFilter(e => e.IdCondominio == CurrentTenantId);

        modelBuilder.Entity<ConviteAcesso>().HasKey(c => c.IdConvite);
        modelBuilder.Entity<ConviteAcesso>().HasQueryFilter(c => c.IdCondominio == CurrentTenantId);
        modelBuilder.Entity<ConviteAcesso>().Property(c => c.TokenHash).HasMaxLength(64);
        modelBuilder.Entity<ConviteAcesso>().Property(c => c.EmailDestinatario).HasMaxLength(255);

        modelBuilder.Entity<ConfiguracaoEmail>().ToTable("configuracaoemail");
        modelBuilder.Entity<ConfiguracaoEmail>().HasKey(e => e.Id);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.Provedor).HasMaxLength(40);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.ServidorSmtp).HasMaxLength(255);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.UsuarioSmtp).HasMaxLength(255);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.SenhaCriptografada).HasMaxLength(2000);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.NomeRemetente).HasMaxLength(200);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.EmailRemetente).HasMaxLength(255);
        modelBuilder.Entity<ConfiguracaoEmail>().Property(e => e.ReplyTo).HasMaxLength(255);
        modelBuilder.Entity<ConfiguracaoEmail>().HasIndex(e => e.Ativo).HasDatabaseName("IX_configuracaoemail_Ativo");

        modelBuilder.Entity<EmailQueue>().ToTable("emailqueue");
        modelBuilder.Entity<EmailQueue>().HasKey(e => e.Id);
        modelBuilder.Entity<EmailQueue>().Property(e => e.Destinatario).HasMaxLength(255);
        modelBuilder.Entity<EmailQueue>().Property(e => e.Assunto).HasMaxLength(500);
        modelBuilder.Entity<EmailQueue>().Property(e => e.Status).HasMaxLength(20);
        modelBuilder.Entity<EmailQueue>().Property(e => e.MensagemErro).HasMaxLength(2000);
        modelBuilder.Entity<EmailQueue>().Property(e => e.ChaveIdempotencia).HasMaxLength(80);
        modelBuilder.Entity<EmailQueue>().HasIndex(e => e.ChaveIdempotencia)
            .IsUnique()
            .HasDatabaseName("uq_emailqueue_ChaveIdempotencia");
        modelBuilder.Entity<EmailQueue>().HasIndex(e => new { e.Status, e.DataCriacao }).HasDatabaseName("IX_emailqueue_Status_DataCriacao");

        modelBuilder.Entity<RecuperacaoSenhaToken>().ToTable("RecuperacaoSenhaToken");
        modelBuilder.Entity<RecuperacaoSenhaToken>().HasKey(t => t.IdRecuperacaoSenha);
        modelBuilder.Entity<RecuperacaoSenhaToken>().Property(t => t.TokenHash).HasMaxLength(64);
        modelBuilder.Entity<RecuperacaoSenhaToken>().Property(t => t.EmailNormalizado).HasMaxLength(255);
        modelBuilder.Entity<RecuperacaoSenhaToken>().HasIndex(t => t.TokenHash).IsUnique();
        modelBuilder.Entity<RecuperacaoSenhaToken>().HasIndex(t => new { t.IdPessoa, t.Estado });

        ConfigureEntityKeys(modelBuilder);
        ConfigureTenantQueryFilters(modelBuilder);
        ConfigureLegacyVarcharDecimals(modelBuilder);

        modelBuilder.Entity<Unidade>()
            .Property(u => u.IdUnidade)
            .ValueGeneratedOnAdd();

        // IdCondominio é a própria chave do tenant, gerada na inclusão. Não reutilizar o tenant da sessão.
        modelBuilder.Entity<Condominio>()
            .Property(c => c.IdCondominio)
            .ValueGeneratedOnAdd();

        modelBuilder.Entity<FuncaoColaborador>(e =>
        {
            e.ToTable("FuncaoColaborador");
            e.HasKey(x => x.IdFuncaoColaborador);
            e.Property(x => x.IdFuncaoColaborador).ValueGeneratedOnAdd();
            e.Property(x => x.Descricao).HasMaxLength(80).IsRequired();
            e.HasIndex(x => x.Descricao).IsUnique();
        });

        modelBuilder.Entity<Colaborador>(e =>
        {
            e.ToTable("Colaborador");
            e.HasKey(x => x.IdColaborador);
            e.Property(x => x.IdColaborador).ValueGeneratedOnAdd();
            e.Property(x => x.CTPS).HasMaxLength(20).IsRequired();
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<PessoaPreferenciaNotificacao>(e =>
        {
            e.ToTable("PessoaPreferenciaNotificacao");
            e.HasKey(x => new { x.IdPessoa, x.CodigoTipo });
            e.Property(x => x.CodigoTipo).HasMaxLength(60).IsRequired();
            e.HasOne<Pessoa>().WithMany().HasForeignKey(x => x.IdPessoa)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<EncomendaSequenciaCodigo>(e =>
        {
            e.ToTable("EncomendaSequenciaCodigo");
            e.HasKey(x => new { x.IdCondominio, x.Ano });
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaEvento>(e =>
        {
            e.ToTable("EncomendaEvento");
            e.HasKey(x => x.IdEncomendaEvento);
            e.Property(x => x.TipoEvento).HasMaxLength(40).IsRequired();
            e.Property(x => x.Detalhe).HasMaxLength(2000);
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaAutorizacaoRetirada>(e =>
        {
            e.ToTable("EncomendaAutorizacaoRetirada");
            e.HasKey(x => x.IdAutorizacaoRetirada);
            e.Property(x => x.NomeTerceiro).HasMaxLength(200).IsRequired();
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaPassaporteRetirada>(e =>
        {
            e.ToTable("EncomendaPassaporteRetirada");
            e.HasKey(x => x.IdPassaporteRetirada);
            e.Property(x => x.CredencialHash).HasMaxLength(64).IsRequired();
            e.Property(x => x.CredencialCriptografada).HasMaxLength(512);
            e.Property(x => x.NomeTerceiroExibicao).HasMaxLength(200);
            e.HasIndex(x => x.CredencialHash).IsUnique().HasDatabaseName("uq_EncomendaPassaporte_CredencialHash");
            e.HasIndex(x => new { x.IdCondominio, x.Situacao, x.DataValidade })
                .HasDatabaseName("idx_EncomendaPassaporte_Tenant_Situacao");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaPassaporteItem>(e =>
        {
            e.ToTable("EncomendaPassaporteItem");
            e.HasKey(x => x.IdPassaporteItem);
            e.Property(x => x.IdAutorizacaoRetirada).IsRequired(false);
            e.HasIndex(x => new { x.IdPassaporteRetirada, x.SituacaoItem })
                .HasDatabaseName("idx_EncomendaPassaporteItem_Passaporte");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaPassaporteValidacaoSessao>(e =>
        {
            e.ToTable("EncomendaPassaporteValidacaoSessao");
            e.HasKey(x => x.IdPassaporteValidacaoSessao);
            e.Property(x => x.TokenHash).HasMaxLength(64).IsRequired();
            e.HasIndex(x => x.TokenHash).IsUnique().HasDatabaseName("uq_EncomendaPassaporteSessao_TokenHash");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaNotificacaoEmail>(e =>
        {
            e.ToTable("EncomendaNotificacaoEmail");
            e.HasKey(x => x.IdEncomendaNotificacaoEmail);
            e.Property(x => x.CodigoTipo).HasMaxLength(60).IsRequired();
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.IdGuardaEncomenda, x.CodigoTipo })
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotificacao_Encomenda_Tipo");
            e.HasIndex(x => new { x.Situacao, x.DataCriacao })
                .HasDatabaseName("IX_EncomendaNotificacao_Situacao");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaNotificacaoEmailDestinatario>(e =>
        {
            e.ToTable("EncomendaNotificacaoEmailDestinatario");
            e.HasKey(x => x.IdEncomendaNotificacaoEmailDestinatario);
            e.Property(x => x.ChaveIdempotencia).HasMaxLength(80).IsRequired();
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.IdEncomendaNotificacaoEmail, x.IdPessoa })
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotifEmailDest_Outbox_Pessoa");
            e.HasIndex(x => x.ChaveIdempotencia)
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotifEmailDest_ChaveIdempotencia");
            e.HasIndex(x => new { x.Situacao, x.DataUltimaTentativa })
                .HasDatabaseName("IX_EncomendaNotifEmailDest_Situacao");
        });

        modelBuilder.Entity<PessoaNotificacaoEncomendaDelegado>(e =>
        {
            e.ToTable("PessoaNotificacaoEncomendaDelegado");
            e.HasKey(x => x.IdPessoaNotificacaoEncomendaDelegado);
            e.HasIndex(x => new { x.IdVinculoTitular, x.IdPessoaDelegada })
                .IsUnique()
                .HasDatabaseName("uq_PessoaNotifEncDelegado_Vinculo_Pessoa");
            e.HasIndex(x => new { x.IdCondominio, x.IdVinculoTitular })
                .HasDatabaseName("IX_PessoaNotifEncDelegado_Condominio_Vinculo");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<PessoaDispositivoPush>(e =>
        {
            e.ToTable("PessoaDispositivoPush");
            e.HasKey(x => x.IdPessoaDispositivoPush);
            e.Property(x => x.InstalacaoId)
                .HasMaxLength(36)
                .IsRequired()
                .HasColumnType("char(36)")
                .HasConversion(v => Guid.Parse(v), v => v.ToString("D"));
            e.Property(x => x.FcmToken).HasMaxLength(512).IsRequired();
            e.Property(x => x.Plataforma).HasMaxLength(20).IsRequired();
            e.Property(x => x.Situacao).HasMaxLength(20).IsRequired();
            e.HasIndex(x => x.InstalacaoId).IsUnique().HasDatabaseName("uq_PessoaDispositivoPush_Instalacao");
            e.HasIndex(x => new { x.IdPessoa, x.Situacao }).HasDatabaseName("IX_PessoaDispositivoPush_Pessoa_Situacao");
        });

        modelBuilder.Entity<EncomendaNotificacaoPush>(e =>
        {
            e.ToTable("EncomendaNotificacaoPush");
            e.HasKey(x => x.IdEncomendaNotificacaoPush);
            e.Property(x => x.CodigoTipo).HasMaxLength(60).IsRequired();
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.IdGuardaEncomenda, x.CodigoTipo })
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotificacaoPush_Encomenda_Tipo");
            e.HasIndex(x => new { x.Situacao, x.DataCriacao })
                .HasDatabaseName("IX_EncomendaNotificacaoPush_Situacao");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<EncomendaNotificacaoPushDispositivo>(e =>
        {
            e.ToTable("EncomendaNotificacaoPushDispositivo");
            e.HasKey(x => x.IdEncomendaNotificacaoPushDispositivo);
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.Property(x => x.FcmMessageId).HasMaxLength(200);
            e.Property(x => x.CodigoErro).HasMaxLength(120);
            e.HasIndex(x => new { x.IdEncomendaNotificacaoPush, x.IdPessoaDispositivoPush })
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotificacaoPushDisp_Outbox_Device");
        });

        modelBuilder.Entity<EncomendaNotificacaoPushDestinatario>(e =>
        {
            e.ToTable("EncomendaNotificacaoPushDestinatario");
            e.HasKey(x => x.IdEncomendaNotificacaoPushDestinatario);
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.IdEncomendaNotificacaoPush, x.IdPessoa })
                .IsUnique()
                .HasDatabaseName("uq_EncomendaNotifPushDest_Outbox_Pessoa");
        });

        modelBuilder.Entity<GuardaEncomenda>(e =>
        {
            e.Property(x => x.CodigoEncomenda).HasMaxLength(32);
            e.Property(x => x.Transportadora).HasMaxLength(120);
            e.Property(x => x.CodigoRastreio).HasMaxLength(120);
            e.Property(x => x.ChaveFotoEncomenda).HasMaxLength(512);
            e.Property(x => x.NomeRetirante).HasMaxLength(200);
            e.Property(x => x.DocumentoRetirante).HasMaxLength(40);
            e.HasIndex(x => new { x.IdCondominio, x.CodigoEncomenda }).IsUnique()
                .HasDatabaseName("uq_GuardaEncomenda_Condominio_Codigo");
        });

        modelBuilder.Entity<CategoriaChamado>(e =>
        {
            e.ToTable("CategoriaChamado");
            e.HasKey(x => x.IdCategoriaChamado);
            e.Property(x => x.Nome).HasMaxLength(120).IsRequired();
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<VeiculoTipo>(e =>
        {
            e.ToTable("VeiculoTipo");
            e.HasKey(x => x.IdVeiculoTipo);
            e.Property(x => x.Nome).HasMaxLength(50).IsRequired();
            e.HasIndex(x => x.Nome).IsUnique().HasDatabaseName("uq_VeiculoTipo_Nome");
            e.HasIndex(x => x.Ativo).HasDatabaseName("idx_VeiculoTipo_Ativo");
        });

        modelBuilder.Entity<VeiculoFabricante>(e =>
        {
            e.ToTable("VeiculoFabricante");
            e.HasKey(x => x.IdVeiculoFabricante);
            e.Property(x => x.Nome).HasMaxLength(100).IsRequired();
            e.HasIndex(x => x.Nome).HasDatabaseName("idx_VeiculoFabricante_Nome");
            e.HasIndex(x => x.Excluido).HasDatabaseName("idx_VeiculoFabricante_Excluido");
        });

        modelBuilder.Entity<VeiculoModelo>(e =>
        {
            e.ToTable("VeiculoModelo");
            e.HasKey(x => x.IdVeiculoModelo);
            e.Property(x => x.Nome).HasMaxLength(100).IsRequired();
            e.HasIndex(x => new { x.IdVeiculoFabricante, x.Nome }).HasDatabaseName("idx_VeiculoModelo_Fab_Nome");
            e.HasIndex(x => x.Excluido).HasDatabaseName("idx_VeiculoModelo_Excluido");
            e.HasOne(x => x.Fabricante).WithMany(f => f.Modelos).HasForeignKey(x => x.IdVeiculoFabricante)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Tipo).WithMany(t => t.Modelos).HasForeignKey(x => x.IdVeiculoTipo)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Chamado>(e =>
        {
            e.ToTable("Chamado");
            e.HasKey(x => x.IdChamado);
            e.Property(x => x.Assunto).HasMaxLength(200).IsRequired();
            e.Property(x => x.LocalProblema).HasMaxLength(300).IsRequired();
            e.HasIndex(x => new { x.IdChamado, x.IdCondominio }).IsUnique()
                .HasDatabaseName("uq_Chamado_IdCondominio");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ChamadoHistorico>(e =>
        {
            e.ToTable("ChamadoHistorico");
            e.HasKey(x => x.IdChamadoHistorico);
            e.Property(x => x.TipoHistorico).HasMaxLength(40).IsRequired();
            e.Property(x => x.ChavePublicacao).HasMaxLength(64);
            e.HasIndex(x => new { x.IdChamadoHistorico, x.IdCondominio }).IsUnique()
                .HasDatabaseName("uq_ChamadoHistorico_IdCondominio");
            e.HasIndex(x => new { x.IdChamado, x.ChavePublicacao }).IsUnique()
                .HasDatabaseName("uq_ChamadoHistorico_ChavePublicacao");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ArquivoArmazenado>(e =>
        {
            e.ToTable("ArquivoArmazenado");
            e.HasKey(x => x.IdArquivoArmazenado);
            e.Property(x => x.ChaveArmazenamento).HasMaxLength(512).IsRequired();
            e.Property(x => x.ContentType).HasMaxLength(127).IsRequired();
            e.HasIndex(x => x.ChaveArmazenamento).IsUnique().HasDatabaseName("uq_ArquivoArmazenado_Chave");
            e.HasIndex(x => new { x.IdArquivoArmazenado, x.IdCondominio }).IsUnique()
                .HasDatabaseName("uq_ArquivoArmazenado_IdCondominio");
            e.HasQueryFilter(x => x.IdCondominio == null || x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ChamadoHistoricoArquivo>(e =>
        {
            e.ToTable("ChamadoHistoricoArquivo");
            e.HasKey(x => x.IdChamadoHistoricoArquivo);
            e.HasIndex(x => x.IdArquivoArmazenado).IsUnique().HasDatabaseName("uq_ChamadoHistArq_Arquivo");
            e.HasIndex(x => new { x.IdChamadoHistorico, x.Ordem }).IsUnique()
                .HasDatabaseName("uq_ChamadoHistArq_Hist_Ordem");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ChamadoSeguidor>(e =>
        {
            e.ToTable("ChamadoSeguidor");
            e.HasKey(x => x.IdChamadoSeguidor);
            e.HasIndex(x => new { x.IdChamado, x.IdVinculo }).IsUnique()
                .HasDatabaseName("uq_ChamadoSeguidor_Chamado_Vinculo");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ChamadoNotificacaoDestinatario>(e =>
        {
            e.ToTable("ChamadoNotificacaoDestinatario");
            e.HasKey(x => x.IdChamadoNotificacaoDestinatario);
            e.HasIndex(x => new { x.IdCondominio, x.IdPerfil }).IsUnique()
                .HasDatabaseName("uq_ChamadoNotifDest_Cond_Perfil");
            e.HasIndex(x => new { x.IdCondominio, x.IdPessoa }).IsUnique()
                .HasDatabaseName("uq_ChamadoNotifDest_Cond_Pessoa");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<ChamadoNotificacaoEntrega>(e =>
        {
            e.ToTable("ChamadoNotificacaoEntrega");
            e.HasKey(x => x.IdChamadoNotificacaoEntrega);
            e.Property(x => x.CodigoTipo).HasMaxLength(60).IsRequired();
            e.Property(x => x.Canal).HasMaxLength(10).IsRequired();
            e.Property(x => x.ChaveIdempotencia).HasMaxLength(80).IsRequired();
            e.Property(x => x.Situacao).HasMaxLength(30).IsRequired();
            e.Property(x => x.UltimoErro).HasMaxLength(500);
            e.HasIndex(x => x.ChaveIdempotencia).IsUnique().HasDatabaseName("uq_ChamadoNotifEntrega_Chave");
            e.HasIndex(x => new { x.Situacao, x.ProximaTentativaEm, x.DataCriacao })
                .HasDatabaseName("idx_ChamadoNotifEntrega_Situacao");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<CondominioAppSyncRevision>(e =>
        {
            e.ToTable("CondominioAppSyncRevision");
            e.HasKey(x => new { x.IdCondominio, x.CodigoModulo });
            e.Property(x => x.CodigoModulo).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.DataHoraAtualizacaoUtc).HasDatabaseName("idx_CondominioAppSyncRevision_Atualizado");
        });

        modelBuilder.Entity<AppBanner>(e =>
        {
            e.ToTable("AppBanner");
            e.HasKey(x => x.IdBanner);
            e.Property(x => x.Titulo).HasMaxLength(120).IsRequired();
            e.Property(x => x.Subtitulo).HasMaxLength(255);
            e.Property(x => x.RotuloAcao).HasMaxLength(60);
            e.Property(x => x.CodigoIcone).HasMaxLength(60);
            e.Property(x => x.CorDestaque).HasMaxLength(7);
            e.Property(x => x.ModeloTemplateId).HasMaxLength(40);
            e.Property(x => x.ChaveImagemLateral).HasMaxLength(512);
            e.Property(x => x.ChaveArteCompleta).HasMaxLength(512);
            e.Property(x => x.NotificacaoTitulo).HasMaxLength(120);
            e.Property(x => x.NotificacaoMensagem).HasMaxLength(500);
            e.HasIndex(x => new { x.IdBanner, x.IdCondominio }).IsUnique()
                .HasDatabaseName("uq_AppBanner_IdCondominio");
            e.HasOne<AppBanner>()
                .WithMany()
                .HasForeignKey(x => new { x.IdBannerOrigem, x.IdCondominio })
                .HasPrincipalKey(x => new { x.IdBanner, x.IdCondominio })
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("fk_AppBanner_IdBannerOrigem");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<Banco>(b =>
        {
            b.Property(e => e.IdBanco).ValueGeneratedOnAdd();
            b.Property(e => e.CodigoBanco).HasMaxLength(3);
            b.Property(e => e.DigitoVerificador).HasMaxLength(1);
            b.Property(e => e.Nome).HasMaxLength(255).IsRequired();
            b.Property(e => e.ISPB).HasMaxLength(8).IsRequired();
            b.Property(e => e.CNPJ).HasMaxLength(14);
            b.Property(e => e.Ativo).IsRequired();
            b.HasIndex(e => e.CodigoBanco).IsUnique().HasDatabaseName("uq_Banco_CodigoBanco");
            b.HasIndex(e => e.ISPB).IsUnique().HasDatabaseName("uq_Banco_ISPB");
        });

        modelBuilder.Entity<Veiculo>(e =>
        {
            e.ToTable("Veiculo");
            e.HasKey(x => x.IdVeiculo);
            e.Property(x => x.Placa).HasMaxLength(50).IsRequired();
            e.HasIndex(x => new { x.IdCondominio, x.Placa }).IsUnique()
                .HasDatabaseName("uq_Veiculo_Condo_Placa");
            e.HasOne(x => x.Modelo).WithMany().HasForeignKey(x => x.IdVeiculoModelo)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Unidade).WithMany().HasForeignKey(x => x.IdUnidade)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<Vaga>(e =>
        {
            e.ToTable("Vaga");
            e.HasKey(x => x.IdVaga);
            e.Property(x => x.CodigoVaga).HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.IdCondominio, x.CodigoVaga }).IsUnique()
                .HasDatabaseName("uq_Vaga_Condo_Codigo");
            e.HasOne(x => x.Unidade).WithMany().HasForeignKey(x => x.IdUnidade)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<VeiculoMovimentacao>(e =>
        {
            e.ToTable("VeiculoMovimentacao");
            e.HasKey(x => x.IdVeiculoMovimentacao);
            e.Property(x => x.IdVeiculoMovimentacao).ValueGeneratedOnAdd();
            e.Property(x => x.DataHoraEntrada).HasColumnType("datetime(3)");
            e.HasIndex(x => new { x.IdCondominio, x.IdVeiculo }).IsUnique()
                .HasDatabaseName("uq_VeiculoMov_Condo_Veiculo");
            e.HasOne(x => x.Veiculo).WithMany().HasForeignKey(x => x.IdVeiculo)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<VeiculoMovimentacaoHistorico>(e =>
        {
            e.ToTable("VeiculoMovimentacaoHistorico");
            e.HasKey(x => x.IdVeiculoMovimentacao);
            e.Property(x => x.IdVeiculoMovimentacao).ValueGeneratedNever();
            e.Property(x => x.DataHoraEntrada).HasColumnType("datetime(3)");
            e.Property(x => x.DataHoraSaida).HasColumnType("datetime(3)");
            e.HasOne(x => x.Veiculo).WithMany().HasForeignKey(x => x.IdVeiculo)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.IdCondominio, x.DataHoraSaida })
                .HasDatabaseName("idx_VeiculoMovHist_Condo_Saida");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        modelBuilder.Entity<AuditoriaLog>(e =>
        {
            e.ToTable("AuditoriaLog");
            e.HasKey(x => x.IdAuditoria);
            e.Property(x => x.IdAuditoria).ValueGeneratedOnAdd();
            e.Property(x => x.Entidade).HasMaxLength(64).IsRequired();
            e.Property(x => x.EntidadeId).HasMaxLength(64).IsRequired();
            e.Property(x => x.TipoOperacao).HasConversion<byte>();
            e.Property(x => x.Acao).HasMaxLength(40).IsRequired();
            e.Property(x => x.DataHora).HasColumnType("datetime(3)");
            e.Property(x => x.Origem).HasConversion<byte>();
            e.Property(x => x.Ip).HasMaxLength(45);
            e.Property(x => x.Dados).HasColumnType("json");
            e.HasIndex(x => new { x.IdCondominio, x.DataHora, x.IdAuditoria })
                .HasDatabaseName("idx_AuditoriaLog_Condo_Data");
            e.HasIndex(x => new { x.IdCondominio, x.Entidade, x.EntidadeId, x.DataHora })
                .HasDatabaseName("idx_AuditoriaLog_Condo_Entidade");
            e.HasIndex(x => new { x.IdCondominio, x.IdPessoaAtor, x.DataHora })
                .HasDatabaseName("idx_AuditoriaLog_Condo_Pessoa");
            e.HasQueryFilter(x => x.IdCondominio == CurrentTenantId);
        });

        base.OnModelCreating(modelBuilder);
    }
}
