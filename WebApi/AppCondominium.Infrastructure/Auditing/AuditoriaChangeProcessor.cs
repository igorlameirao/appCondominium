using System.Text.Json;
using System.Text.Json.Nodes;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace AppCondominium.Infrastructure.Auditing;

public sealed class AuditoriaChangeProcessor
{
    private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = false };

    public async Task<List<AuditoriaLog>> CapturarAsync(
        AppDbContext db,
        IAuditoriaContexto contexto,
        IAuditoriaCaptura captura,
        CancellationToken ct)
    {
        await contexto.ResolverAsync(ct);

        var pendentes = new List<Rascunho>();
        var folded = db.ChangeTracker.Entries()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .Where(e => AuditoriaEntityCatalog.Folded.Contains(e.Metadata.ClrType.Name))
            .ToList();

        foreach (var entry in db.ChangeTracker.Entries()
                     .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var nome = entry.Metadata.ClrType.Name;
            if (!AuditoriaEntityCatalog.Allowlist.Contains(nome))
                continue;
            if (captura.SuprimirCaptura && nome == "PermissionKey")
                continue;
            if (captura.SuprimirCaptura)
                continue;

            pendentes.Add(await MontarRascunhoAsync(db, entry, folded, contexto, ct));
        }

        foreach (var filho in folded)
        {
            var paiNome = filho.Metadata.ClrType.Name is "PerfilPermissao" ? "PerfilAcesso" : "Pessoa";
            if (pendentes.Any(p => p.Entidade == paiNome && MesmoPai(filho, p.EntidadeId)))
                continue;
            var sintetico = await MontarRascunhoFilhoAsync(db, filho, paiNome, contexto, ct);
            if (sintetico != null)
                pendentes.Add(sintetico);
        }

        foreach (var acao in captura.AcoesPendentes)
        {
            if (!AuditoriaAcoes.Codigos.Contains(acao.Acao))
                throw new InvalidOperationException($"Ação de auditoria não padronizada: {acao.Acao}.");
            if (AuditoriaAcoes.ExigeJustificativa(acao.Acao) && string.IsNullOrWhiteSpace(acao.Justificativa))
                throw new InvalidOperationException("Justificativa obrigatória para cancelamento.");

            pendentes.RemoveAll(r =>
                r.Entidade == acao.Entidade
                && (r.EntidadeId == acao.EntidadeId
                    || (r.ChaveTemporaria && (string.IsNullOrWhiteSpace(acao.EntidadeId) || acao.EntidadeId == "0"))));

            var dados = MesclarJustificativa(acao.Dados, acao.Justificativa);
            pendentes.Add(new Rascunho
            {
                Entidade = acao.Entidade,
                EntidadeId = acao.EntidadeId,
                Tipo = TipoOperacaoAuditoria.AcaoNegocio,
                Acao = acao.Acao,
                Dados = AuditoriaSensitiveData.SanitizarJson(dados),
                IdCondominio = AuditoriaEntityCatalog.EhGlobal(acao.Entidade) ? null : contexto.IdCondominio,
                ChaveTemporaria = false
            });
        }

        var agora = DateTime.UtcNow;
        return pendentes.Select(r => new AuditoriaLog
        {
            IdCondominio = r.IdCondominio,
            Entidade = r.Entidade,
            EntidadeId = r.EntidadeId,
            TipoOperacao = r.Tipo,
            Acao = r.Acao,
            IdPessoaAtor = contexto.IdPessoa,
            IdVinculoAtor = contexto.IdVinculo,
            IdPerfilAtor = contexto.IdPerfil,
            DataHora = agora,
            Origem = contexto.Origem,
            Ip = contexto.Ip,
            Dados = r.Dados
        }).ToList();
    }

    public static bool PossuiChavePrimariaTemporaria(EntityEntry entry) =>
        entry.Properties.Any(p => p.Metadata.IsPrimaryKey() && p.IsTemporary);

    public void ExigirEntidadeIdsDefinitivos(IReadOnlyList<AuditoriaLog> logs, IReadOnlyList<EntityEntry> addedAntes)
    {
        foreach (var log in logs)
        {
            if (log.EntidadeId.Contains("__tmp__", StringComparison.Ordinal))
                throw new InvalidOperationException(
                    $"AuditoriaLog: EntidadeId ainda temporário após persistência da entidade {log.Entidade}.");

            var entry = addedAntes.FirstOrDefault(e => e.Metadata.ClrType.Name == log.Entidade
                                                       || NomePai(e.Metadata.ClrType.Name) == log.Entidade);
            if (entry != null && PossuiChavePrimariaTemporaria(entry))
                throw new InvalidOperationException(
                    $"AuditoriaLog: chave primária EF ainda temporária para {log.Entidade}.");
        }
    }

    public void CompletarChavesTemporarias(AppDbContext db, List<AuditoriaLog> logs, List<EntityEntry> addedAntes)
    {
        foreach (var log in logs)
        {
            var entry = addedAntes.FirstOrDefault(e => e.Metadata.ClrType.Name == log.Entidade
                                                       || NomePai(e.Metadata.ClrType.Name) == log.Entidade);
            if (entry == null || PossuiChavePrimariaTemporaria(entry))
                continue;
            log.EntidadeId = FormatarId(entry);
            if (!string.IsNullOrEmpty(log.Dados))
            {
                var raiz = JsonNode.Parse(log.Dados) as JsonObject ?? new JsonObject();
                foreach (var pk in entry.Properties.Where(p => p.Metadata.IsPrimaryKey()))
                    raiz[pk.Metadata.Name] = JsonSerializer.SerializeToNode(pk.CurrentValue, JsonOpts);
                log.Dados = AuditoriaSensitiveData.SanitizarJson(raiz.ToJsonString(JsonOpts));
            }
        }
    }

    private async Task<Rascunho> MontarRascunhoAsync(
        AppDbContext db,
        EntityEntry entry,
        List<EntityEntry> folded,
        IAuditoriaContexto contexto,
        CancellationToken ct)
    {
        var nome = entry.Metadata.ClrType.Name;
        await ValidarTenantAsync(db, entry, contexto, ct);

        var tipo = entry.State switch
        {
            EntityState.Added => TipoOperacaoAuditoria.Inclusao,
            EntityState.Deleted => TipoOperacaoAuditoria.Exclusao,
            _ => TipoOperacaoAuditoria.Alteracao
        };

        var acao = ResolverAcao(entry);
        var dados = MontarDados(entry, folded.Where(f => PertenceAoPai(f, entry)).ToList());
        var id = FormatarId(entry);
        var temporaria = PossuiChavePrimariaTemporaria(entry)
                         || id.Contains("__tmp__", StringComparison.Ordinal);

        return new Rascunho
        {
            Entidade = nome,
            EntidadeId = id,
            Tipo = tipo,
            Acao = acao,
            Dados = dados,
            IdCondominio = AuditoriaEntityCatalog.EhGlobal(nome) ? null : ResolverTenantLog(entry, contexto),
            ChaveTemporaria = temporaria
        };
    }

    private static string ResolverAcao(EntityEntry entry)
    {
        if (entry.State == EntityState.Added)
            return AuditoriaAcoes.Incluir;
        if (entry.State == EntityState.Deleted)
            return AuditoriaAcoes.Excluir;

        var ativo = entry.Properties.FirstOrDefault(p =>
            p.Metadata.Name is "Ativo" or "Excluido");
        if (ativo is { IsModified: true })
        {
            if (ativo.Metadata.Name == "Ativo")
            {
                var atual = ToBool(ativo.CurrentValue);
                var original = ToBool(ativo.OriginalValue);
                if (original && !atual) return AuditoriaAcoes.Inativar;
                if (!original && atual) return AuditoriaAcoes.Reativar;
            }
            if (ativo.Metadata.Name == "Excluido")
            {
                var atual = ToBool(ativo.CurrentValue);
                var original = ToBool(ativo.OriginalValue);
                if (!original && atual) return AuditoriaAcoes.Inativar;
                if (original && !atual) return AuditoriaAcoes.Restaurar;
            }
        }

        return AuditoriaAcoes.Alterar;
    }

    private static string? MontarDados(EntityEntry entry, List<EntityEntry> filhos)
    {
        var mapa = new Dictionary<string, object?>(StringComparer.Ordinal);
        if (entry.State == EntityState.Modified)
        {
            foreach (var p in entry.Properties.Where(p => p.IsModified && !p.Metadata.IsPrimaryKey()))
                mapa[p.Metadata.Name] = new { de = p.OriginalValue, para = p.CurrentValue };
        }
        else
        {
            var valores = entry.State == EntityState.Deleted ? entry.OriginalValues : entry.CurrentValues;
            foreach (var p in entry.Properties)
                mapa[p.Metadata.Name] = valores[p.Metadata.Name];
        }

        foreach (var filho in filhos)
        {
            var prefixo = filho.Metadata.ClrType.Name;
            foreach (var p in filho.Properties)
            {
                if (filho.State == EntityState.Modified && !p.IsModified)
                    continue;
                mapa[$"{prefixo}.{p.Metadata.Name}"] = filho.State == EntityState.Deleted
                    ? p.OriginalValue
                    : p.CurrentValue;
            }
        }

        var sanitizado = AuditoriaSensitiveData.SanitizarMapa(mapa);
        return sanitizado.Count == 0 ? null : JsonSerializer.Serialize(sanitizado, JsonOpts);
    }

    private static async Task ValidarTenantAsync(
        AppDbContext db,
        EntityEntry entry,
        IAuditoriaContexto contexto,
        CancellationToken ct)
    {
        var nome = entry.Metadata.ClrType.Name;
        if (AuditoriaEntityCatalog.EhGlobal(nome))
            return;

        var tenantEntidade = LerIdCondominio(entry);
        if (nome == "Pessoa")
        {
            var tenant = contexto.IdCondominio ?? db.CurrentTenantId;
            if (tenant == 0)
                return;
            // Inclusão: IdPessoa ainda pode ser 0 no MySQL; o vínculo entra no mesmo fluxo/transação.
            if (entry.State == EntityState.Added)
                return;
            var idPessoa = entry.Property("IdPessoa").CurrentValue as uint?
                           ?? entry.Property("IdPessoa").OriginalValue as uint?;
            if (!await PessoaVisivelNoTenantAsync(db, idPessoa, tenant, ct))
                throw new InvalidOperationException("Pessoa sem vínculo no tenant da operação.");
            return;
        }

        if (tenantEntidade is uint idCondo)
        {
            var tenant = contexto.IdCondominio ?? (db.CurrentTenantId == 0 ? idCondo : db.CurrentTenantId);
            if (tenant != 0 && idCondo != tenant)
                throw new InvalidOperationException("Tenant da entidade auditada diverge do tenant da operação.");
        }
    }

    private static async Task<bool> PessoaVisivelNoTenantAsync(AppDbContext db, uint? idPessoa, uint tenant, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var noTracker = db.ChangeTracker.Entries<PessoaVinculo>()
            .Any(e => e.State != EntityState.Deleted
                      && e.Entity.IdCondominio == tenant
                      && (e.Entity.IdPessoa == idPessoa || idPessoa is null or 0 || e.Entity.IdPessoa is null or 0));
        if (noTracker)
            return true;

        if (idPessoa is null or 0)
            return db.ChangeTracker.Entries<PessoaVinculo>().Any(e => e.State == EntityState.Added && e.Entity.IdCondominio == tenant);

        // Inclusão de Pessoa no tenant da sessão: o vínculo pode ser gravado no mesmo fluxo de negócio.
        if (db.ChangeTracker.Entries<Pessoa>().Any(e => e.State == EntityState.Added && e.Entity.IdPessoa == idPessoa))
            return true;

        return await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking().AnyAsync(v =>
            v.IdPessoa == idPessoa
            && v.IdCondominio == tenant
            && v.DataInicio != null
            && v.DataInicio <= hoje
            && (v.DataFim == null || v.DataFim >= hoje), ct)
            || await db.Fornecedor.IgnoreQueryFilters().AsNoTracking()
                .AnyAsync(f => f.IdPessoa == idPessoa && f.IdCondominio == tenant, ct);
    }

    private static uint? ResolverTenantLog(EntityEntry entry, IAuditoriaContexto contexto)
    {
        if (entry.Metadata.ClrType.Name == "Condominio")
            return LerIdCondominio(entry) ?? contexto.IdCondominio;
        return LerIdCondominio(entry) ?? contexto.IdCondominio;
    }

    private static uint? LerIdCondominio(EntityEntry entry)
    {
        var prop = entry.Properties.FirstOrDefault(p => p.Metadata.Name == "IdCondominio");
        if (prop == null)
            return null;
        var valor = entry.State == EntityState.Deleted ? prop.OriginalValue : prop.CurrentValue;
        return valor switch
        {
            uint u => u,
            int i when i > 0 => (uint)i,
            _ => null
        };
    }

    public static string FormatarId(EntityEntry entry)
    {
        var pks = entry.Properties.Where(p => p.Metadata.IsPrimaryKey()).ToList();
        var partes = new List<string>();
        foreach (var pk in pks)
        {
            if (pk.IsTemporary)
            {
                partes.Add("__tmp__");
                continue;
            }
            var valor = entry.State == EntityState.Deleted ? pk.OriginalValue : pk.CurrentValue;
            if (valor is null || (valor is uint u && u == 0) || (valor is int i && i == 0))
                partes.Add("__tmp__");
            else
                partes.Add(Convert.ToString(valor) ?? "");
        }
        return string.Join("|", partes);
    }

    private async Task<Rascunho?> MontarRascunhoFilhoAsync(
        AppDbContext db,
        EntityEntry filho,
        string paiNome,
        IAuditoriaContexto contexto,
        CancellationToken ct)
    {
        if (paiNome == "Pessoa")
        {
            var idPessoa = filho.Property("IdPessoa").CurrentValue as uint?
                           ?? filho.Property("IdPessoa").OriginalValue as uint?;
            if (idPessoa is null or 0)
                return null;
            var pessoa = await db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .FirstOrDefaultAsync(p => p.IdPessoa == idPessoa, ct);
            if (pessoa == null)
                return null;
            var tenant = contexto.IdCondominio ?? db.CurrentTenantId;
            if (tenant != 0 && !await PessoaVisivelNoTenantAsync(db, idPessoa, tenant, ct))
                throw new InvalidOperationException("Pessoa sem vínculo no tenant da operação.");

            var mapa = new Dictionary<string, object?>
            {
                ["IdPessoa"] = pessoa.IdPessoa,
                ["Nome"] = pessoa.Nome,
                ["CPFCNPJ"] = pessoa.CPFCNPJ
            };
            foreach (var p in filho.Properties)
            {
                if (filho.State == EntityState.Modified && !p.IsModified)
                    continue;
                mapa[$"{filho.Metadata.ClrType.Name}.{p.Metadata.Name}"] =
                    filho.State == EntityState.Deleted ? p.OriginalValue : p.CurrentValue;
            }

            return new Rascunho
            {
                Entidade = "Pessoa",
                EntidadeId = idPessoa.Value.ToString(),
                Tipo = TipoOperacaoAuditoria.Alteracao,
                Acao = AuditoriaAcoes.Alterar,
                Dados = JsonSerializer.Serialize(AuditoriaSensitiveData.SanitizarMapa(mapa), JsonOpts),
                IdCondominio = tenant == 0 ? contexto.IdCondominio : tenant,
                ChaveTemporaria = false
            };
        }

        var idPerfil = filho.Property("IdPerfil").CurrentValue as uint? ?? 0;
        return new Rascunho
        {
            Entidade = "PerfilAcesso",
            EntidadeId = idPerfil.ToString(),
            Tipo = TipoOperacaoAuditoria.Alteracao,
            Acao = AuditoriaAcoes.Alterar,
            Dados = MontarDados(filho, []),
            IdCondominio = null,
            ChaveTemporaria = false
        };
    }

    private static bool MesmoPai(EntityEntry filho, string entidadeId)
    {
        if (filho.Metadata.ClrType.Name is "Pessoafisica" or "PessoaJuridica")
        {
            var id = filho.Property("IdPessoa").CurrentValue ?? filho.Property("IdPessoa").OriginalValue;
            return Convert.ToString(id) == entidadeId || entidadeId.Contains("__tmp__", StringComparison.Ordinal);
        }
        var idPerfil = filho.Property("IdPerfil").CurrentValue;
        return Convert.ToString(idPerfil) == entidadeId;
    }

    private static bool PertenceAoPai(EntityEntry filho, EntityEntry pai)
    {
        var nomeFilho = filho.Metadata.ClrType.Name;
        var nomePai = pai.Metadata.ClrType.Name;
        if (nomePai == "Pessoa" && nomeFilho is "Pessoafisica" or "PessoaJuridica")
        {
            var idFilho = filho.Property("IdPessoa").CurrentValue ?? filho.Property("IdPessoa").OriginalValue;
            var idPai = pai.Property("IdPessoa").CurrentValue ?? pai.Property("IdPessoa").OriginalValue;
            return Equals(idFilho, idPai) || idPai is null or 0u;
        }
        if (nomePai == "PerfilAcesso" && nomeFilho == "PerfilPermissao")
        {
            var idFilho = filho.Property("IdPerfil").CurrentValue;
            var idPai = pai.Property("IdPerfil").CurrentValue;
            return Equals(idFilho, idPai);
        }
        return false;
    }

    private static string NomePai(string nome) => nome switch
    {
        "Pessoafisica" or "PessoaJuridica" => "Pessoa",
        "PerfilPermissao" => "PerfilAcesso",
        _ => nome
    };

    private static string? MesclarJustificativa(string? dados, string? justificativa)
    {
        if (string.IsNullOrWhiteSpace(justificativa))
            return dados;
        Dictionary<string, object?> mapa;
        try
        {
            mapa = string.IsNullOrWhiteSpace(dados)
                ? new Dictionary<string, object?>()
                : JsonSerializer.Deserialize<Dictionary<string, object?>>(dados) ?? [];
        }
        catch (JsonException)
        {
            mapa = [];
        }
        mapa["justificativa"] = justificativa.Trim();
        return JsonSerializer.Serialize(mapa, JsonOpts);
    }

    private static bool ToBool(object? valor) => valor switch
    {
        bool b => b,
        byte by => by != 0,
        int i => i != 0,
        _ => false
    };

    private sealed class Rascunho
    {
        public string Entidade { get; set; } = "";
        public string EntidadeId { get; set; } = "";
        public TipoOperacaoAuditoria Tipo { get; set; }
        public string Acao { get; set; } = "";
        public string? Dados { get; set; }
        public uint? IdCondominio { get; set; }
        public bool ChaveTemporaria { get; set; }
    }
}
