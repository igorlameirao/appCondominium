using AppCondominium.Application.Common;
using AppCondominium.Application.Dtos;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Auditing;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public sealed class AuditoriaConsultaService : IAuditoriaConsultaService
{
    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;

    public AuditoriaConsultaService(AppDbContext db, ICondominioContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    public Task<PagedResult<AuditoriaListaItemDto>> ListarTenantAsync(AuditoriaFiltroDto filtro, CancellationToken ct = default)
    {
        var id = _tenant.RequireTenantId();
        var compartilhados = AuditoriaEntityCatalog.GlobaisCompartilhadosConsulta;
        var q = _db.AuditoriaLog.IgnoreQueryFilters().AsNoTracking()
            .Where(x => x.IdCondominio == id
                        || (x.IdCondominio == null && compartilhados.Contains(x.Entidade)));
        return ListarAsync(q, filtro, id, ct);
    }

    public async Task<PagedResult<AuditoriaResponsavelLookupDto>> ListarResponsaveisParaFiltroAsync(
        int page, int pageSize, string? filter, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var busca = filter?.Trim();
        if (string.IsNullOrWhiteSpace(busca) || busca.Length < 3)
        {
            return new PagedResult<AuditoriaResponsavelLookupDto>
            {
                Items = Array.Empty<AuditoriaResponsavelLookupDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize
            };
        }

        var hoje = DateOnly.FromDateTime(DateTime.UtcNow);
        var idsPessoa = _db.PessoaVinculo.AsNoTracking()
            .Where(v => v.IdCondominio == tenantId
                        && v.DataInicio <= hoje
                        && (v.DataFim == null || v.DataFim >= hoje))
            .Select(v => v.IdPessoa);

        var q = _db.Pessoa.AsNoTracking()
            .Where(p => p.IdPessoa != null
                        && idsPessoa.Contains(p.IdPessoa)
                        && p.Nome != null
                        && p.Nome.Contains(busca));

        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(p => p.Nome).ThenBy(p => p.IdPessoa)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new AuditoriaResponsavelLookupDto
            {
                IdPessoa = p.IdPessoa!.Value,
                Nome = p.Nome ?? ""
            })
            .ToListAsync(ct);

        return new PagedResult<AuditoriaResponsavelLookupDto>
        {
            Items = items,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<AuditoriaDetalheDto?> ObterTenantAsync(ulong idAuditoria, CancellationToken ct = default)
    {
        var id = _tenant.RequireTenantId();
        var compartilhados = AuditoriaEntityCatalog.GlobaisCompartilhadosConsulta;
        var row = await _db.AuditoriaLog.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(x => x.IdAuditoria == idAuditoria
                                      && (x.IdCondominio == id
                                          || (x.IdCondominio == null && compartilhados.Contains(x.Entidade))), ct);
        return row == null ? null : await MapDetalheAsync(row, id, ct);
    }

    private async Task<PagedResult<AuditoriaListaItemDto>> ListarAsync(
        IQueryable<AuditoriaLog> q,
        AuditoriaFiltroDto filtro,
        uint tenantId,
        CancellationToken ct)
    {
        q = AplicarFiltro(q, filtro);
        var page = Math.Max(1, filtro.Page);
        var size = Math.Clamp(filtro.PageSize, 1, 100);
        var total = await q.CountAsync(ct);
        var rows = await q.OrderByDescending(x => x.DataHora).ThenByDescending(x => x.IdAuditoria)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(x => new AuditoriaListaLinha(
                x.IdAuditoria,
                x.IdCondominio,
                x.Entidade,
                x.EntidadeId,
                x.TipoOperacao,
                x.Acao,
                x.IdPessoaAtor,
                x.IdVinculoAtor,
                x.IdPerfilAtor,
                x.DataHora,
                x.Origem,
                x.Ip))
            .ToListAsync(ct);

        var ctx = await CarregarEnriquecimentoListaAsync(rows, tenantId, ct);
        var items = rows.Select(r => MapListaComContexto(r, tenantId, ctx)).ToList();

        return new PagedResult<AuditoriaListaItemDto>
        {
            Items = items,
            TotalCount = total,
            Page = page,
            PageSize = size
        };
    }

    private static IQueryable<AuditoriaLog> AplicarFiltro(IQueryable<AuditoriaLog> q, AuditoriaFiltroDto filtro)
    {
        if (filtro.DataInicio is DateTime ini)
            q = q.Where(x => x.DataHora >= ini);
        if (filtro.DataFim is DateTime fim)
            q = q.Where(x => x.DataHora <= fim);
        if (!string.IsNullOrWhiteSpace(filtro.Entidade))
            q = q.Where(x => x.Entidade == filtro.Entidade);
        if (!string.IsNullOrWhiteSpace(filtro.EntidadeId))
            q = q.Where(x => x.EntidadeId == filtro.EntidadeId);
        if (filtro.TipoOperacao is { } tipo)
            q = q.Where(x => x.TipoOperacao == tipo);
        if (!string.IsNullOrWhiteSpace(filtro.Acao))
            q = q.Where(x => x.Acao == filtro.Acao);
        if (filtro.IdPessoaAtor is uint pessoa)
            q = q.Where(x => x.IdPessoaAtor == pessoa);
        if (filtro.Origem is { } origem)
            q = q.Where(x => x.Origem == origem);
        if (!string.IsNullOrWhiteSpace(filtro.Modulo))
        {
            var entidades = AuditoriaEntityCatalog.EntidadesDoModulo(filtro.Modulo);
            q = q.Where(x => entidades.Contains(x.Entidade));
        }
        return q;
    }

    private async Task<AuditoriaDetalheDto> MapDetalheAsync(AuditoriaLog row, uint tenantId, CancellationToken ct)
    {
        var linha = AuditoriaListaLinha.FromEntity(row);
        var ctx = await CarregarEnriquecimentoListaAsync(new[] { linha }, tenantId, ct);
        var lista = MapListaComContexto(linha, tenantId, ctx);
        var dados = SanitizarDadosConsulta(row, tenantId);
        return new AuditoriaDetalheDto
        {
            IdAuditoria = lista.IdAuditoria,
            IdCondominio = lista.IdCondominio,
            Entidade = lista.Entidade,
            EntidadeId = lista.EntidadeId,
            EntidadeRotulo = lista.EntidadeRotulo,
            Modulo = lista.Modulo,
            TipoOperacao = lista.TipoOperacao,
            Acao = lista.Acao,
            IdPessoaAtor = lista.IdPessoaAtor,
            NomeAtor = lista.NomeAtor,
            IdVinculoAtor = lista.IdVinculoAtor,
            VinculoAtorRotulo = await ResolverRotuloVinculoAtorAsync(lista.IdVinculoAtor, tenantId, ct),
            IdPerfilAtor = lista.IdPerfilAtor,
            NomePerfil = lista.NomePerfil,
            DataHora = lista.DataHora,
            Origem = lista.Origem,
            Ip = lista.Ip,
            Dados = dados,
            LinhasDados = await AuditoriaDadosApresentacao.MontarLinhasAsync(
                _db, tenantId, dados, row.TipoOperacao, row.Entidade, ct)
        };
    }

    private async Task<string?> ResolverRotuloVinculoAtorAsync(uint? idVinculo, uint tenantId, CancellationToken ct)
    {
        if (idVinculo is not uint id)
            return null;

        var v = await _db.PessoaVinculo.AsNoTracking()
            .Where(x => x.IdVinculo == id && x.IdCondominio == tenantId)
            .Select(x => new { x.IdPessoa, x.CodigoPapelVinculo })
            .FirstOrDefaultAsync(ct);
        if (v == null)
            return null;

        string? nome = null;
        if (v.IdPessoa is uint idPessoa)
        {
            nome = await _db.Pessoa.AsNoTracking()
                .Where(p => p.IdPessoa == idPessoa)
                .Select(p => p.Nome)
                .FirstOrDefaultAsync(ct);
        }

        string? papel = null;
        if (v.CodigoPapelVinculo is uint cod)
        {
            papel = await _db.PapelVinculo.AsNoTracking()
                .Where(p => p.CodigoPapelVinculo == cod)
                .Select(p => p.Descricao)
                .FirstOrDefaultAsync(ct);
        }

        if (!string.IsNullOrWhiteSpace(nome) && !string.IsNullOrWhiteSpace(papel))
            return $"{nome} — {papel}";
        if (!string.IsNullOrWhiteSpace(nome))
            return nome;
        return $"Vínculo #{id}";
    }

    private static string? SanitizarDadosConsulta(AuditoriaLog row, uint tenantId)
    {
        if (row.IdCondominio == tenantId)
            return AuditoriaSensitiveData.SanitizarJson(row.Dados);
        if (row.IdCondominio == null && AuditoriaEntityCatalog.GlobaisCompartilhadosConsulta.Contains(row.Entidade))
            return AuditoriaSensitiveData.SanitizarJsonCatalogoGlobalCompartilhado(
                AuditoriaSensitiveData.SanitizarJson(row.Dados));
        return null;
    }

    private async Task<ListaEnriquecimentoLista> CarregarEnriquecimentoListaAsync(
        IReadOnlyList<AuditoriaListaLinha> rows,
        uint tenantId,
        CancellationToken ct)
    {
        if (rows.Count == 0)
            return ListaEnriquecimentoLista.Vazio;

        var compartilhados = AuditoriaEntityCatalog.GlobaisCompartilhadosConsulta;
        var hoje = DateOnly.FromDateTime(DateTime.UtcNow);

        var pessoasGlobaisParaVinculo = rows
            .Where(r => r.IdPessoaAtor is uint
                        && r.IdCondominio == null
                        && compartilhados.Contains(r.Entidade))
            .Select(r => r.IdPessoaAtor!.Value)
            .Distinct()
            .ToList();

        var pessoasComVinculoAtivo = new HashSet<uint>();
        if (pessoasGlobaisParaVinculo.Count > 0)
        {
            var ids = await _db.PessoaVinculo.AsNoTracking()
                .Where(v => v.IdCondominio == tenantId
                            && v.DataInicio <= hoje
                            && (v.DataFim == null || v.DataFim >= hoje)
                            && v.IdPessoa != null
                            && pessoasGlobaisParaVinculo.Contains(v.IdPessoa.Value))
                .Select(v => v.IdPessoa!.Value)
                .Distinct()
                .ToListAsync(ct);
            pessoasComVinculoAtivo = ids.ToHashSet();
        }

        var idsPessoaNomes = new HashSet<uint>();
        var idsPerfilDescricao = new HashSet<uint>();
        foreach (var row in rows)
        {
            if (!AtorVisivelNoTenant(row, tenantId, compartilhados, pessoasComVinculoAtivo))
                continue;
            if (row.IdPessoaAtor is uint idPessoa)
                idsPessoaNomes.Add(idPessoa);
            if (row.IdPerfilAtor is uint idPerfil)
                idsPerfilDescricao.Add(idPerfil);
        }

        ColetarIdsEntidade(rows, tenantId, out var pessoasEntidade, out var unidades, out var condominios,
            out var veiculoTipos, out var fabricantes, out var modelos, out var perfisEntidade);

        foreach (var id in pessoasEntidade)
            idsPessoaNomes.Add(id);
        foreach (var id in perfisEntidade)
            idsPerfilDescricao.Add(id);

        var nomesPessoa = idsPessoaNomes.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Pessoa.AsNoTracking()
                .Where(p => p.IdPessoa != null && idsPessoaNomes.Contains(p.IdPessoa.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);

        var nomesPerfil = idsPerfilDescricao.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.PerfilAcesso.AsNoTracking()
                .Where(p => idsPerfilDescricao.Contains(p.IdPerfil))
                .ToDictionaryAsync(p => p.IdPerfil, p => p.Descricao, ct);

        var rotulosEntidade = await CarregarRotulosEntidadeEmLoteAsync(
            pessoasEntidade, unidades, condominios, veiculoTipos, fabricantes, modelos, perfisEntidade, ct);

        return new ListaEnriquecimentoLista(
            pessoasComVinculoAtivo,
            nomesPessoa,
            nomesPerfil,
            rotulosEntidade);
    }

    private static void ColetarIdsEntidade(
        IReadOnlyList<AuditoriaListaLinha> rows,
        uint tenantId,
        out HashSet<uint> pessoasEntidade,
        out HashSet<uint> unidades,
        out HashSet<uint> condominios,
        out HashSet<uint> veiculoTipos,
        out HashSet<uint> fabricantes,
        out HashSet<uint> modelos,
        out HashSet<uint> perfisEntidade)
    {
        pessoasEntidade = new HashSet<uint>();
        unidades = new HashSet<uint>();
        condominios = new HashSet<uint>();
        veiculoTipos = new HashSet<uint>();
        fabricantes = new HashSet<uint>();
        modelos = new HashSet<uint>();
        perfisEntidade = new HashSet<uint>();

        foreach (var row in rows)
        {
            if (!TryParseEntidadeId(row.EntidadeId, out var id))
                continue;

            switch (row.Entidade)
            {
                case "Pessoa" when row.IdCondominio == tenantId:
                    pessoasEntidade.Add(id);
                    break;
                case "Unidade" when row.IdCondominio == tenantId:
                    unidades.Add(id);
                    break;
                case "Condominio" when row.IdCondominio == tenantId:
                    condominios.Add(id);
                    break;
                case "VeiculoTipo":
                    veiculoTipos.Add(id);
                    break;
                case "VeiculoFabricante":
                    fabricantes.Add(id);
                    break;
                case "VeiculoModelo":
                    modelos.Add(id);
                    break;
                case "PerfilAcesso" when row.IdCondominio == tenantId:
                    perfisEntidade.Add(id);
                    break;
            }
        }
    }

    private async Task<Dictionary<RotuloEntidadeChave, string?>> CarregarRotulosEntidadeEmLoteAsync(
        HashSet<uint> pessoasEntidade,
        HashSet<uint> unidades,
        HashSet<uint> condominios,
        HashSet<uint> veiculoTipos,
        HashSet<uint> fabricantes,
        HashSet<uint> modelos,
        HashSet<uint> perfisEntidade,
        CancellationToken ct)
    {
        var map = new Dictionary<RotuloEntidadeChave, string?>();

        if (pessoasEntidade.Count > 0)
        {
            var rows = await _db.Pessoa.AsNoTracking()
                .Where(p => p.IdPessoa != null && pessoasEntidade.Contains(p.IdPessoa.Value))
                .Select(p => new { p.IdPessoa, p.Nome })
                .ToListAsync(ct);
            foreach (var p in rows)
                map[new RotuloEntidadeChave("Pessoa", p.IdPessoa!.Value)] = p.Nome;
        }

        if (unidades.Count > 0)
        {
            var rows = await _db.Unidade.AsNoTracking()
                .Where(u => u.IdUnidade != null && unidades.Contains(u.IdUnidade.Value))
                .Select(u => new { IdUnidade = u.IdUnidade!.Value, u.Numero })
                .ToListAsync(ct);
            foreach (var u in rows)
                map[new RotuloEntidadeChave("Unidade", u.IdUnidade)] =
                    u.Numero != null ? u.Numero.ToString() : null;
        }

        if (condominios.Count > 0)
        {
            var rows = await _db.Condominio.AsNoTracking()
                .Where(c => c.IdCondominio != null && condominios.Contains(c.IdCondominio.Value))
                .Select(c => new { IdCondominio = c.IdCondominio!.Value, c.Nome })
                .ToListAsync(ct);
            foreach (var c in rows)
                map[new RotuloEntidadeChave("Condominio", c.IdCondominio)] = c.Nome;
        }

        if (veiculoTipos.Count > 0)
        {
            var rows = await _db.VeiculoTipo.AsNoTracking()
                .Where(v => veiculoTipos.Contains(v.IdVeiculoTipo))
                .Select(v => new { v.IdVeiculoTipo, v.Nome })
                .ToListAsync(ct);
            foreach (var v in rows)
                map[new RotuloEntidadeChave("VeiculoTipo", v.IdVeiculoTipo)] = v.Nome;
        }

        if (fabricantes.Count > 0)
        {
            var rows = await _db.VeiculoFabricante.AsNoTracking()
                .Where(v => fabricantes.Contains(v.IdVeiculoFabricante))
                .Select(v => new { v.IdVeiculoFabricante, v.Nome })
                .ToListAsync(ct);
            foreach (var v in rows)
                map[new RotuloEntidadeChave("VeiculoFabricante", v.IdVeiculoFabricante)] = v.Nome;
        }

        if (modelos.Count > 0)
        {
            var rows = await _db.VeiculoModelo.AsNoTracking()
                .Where(v => modelos.Contains(v.IdVeiculoModelo))
                .Select(v => new { v.IdVeiculoModelo, v.Nome })
                .ToListAsync(ct);
            foreach (var v in rows)
                map[new RotuloEntidadeChave("VeiculoModelo", v.IdVeiculoModelo)] = v.Nome;
        }

        if (perfisEntidade.Count > 0)
        {
            var rows = await _db.PerfilAcesso.AsNoTracking()
                .Where(p => perfisEntidade.Contains(p.IdPerfil))
                .Select(p => new { p.IdPerfil, p.Descricao })
                .ToListAsync(ct);
            foreach (var p in rows)
                map[new RotuloEntidadeChave("PerfilAcesso", p.IdPerfil)] = p.Descricao;
        }

        return map;
    }

    private static AuditoriaListaItemDto MapListaComContexto(
        AuditoriaListaLinha row,
        uint tenantId,
        ListaEnriquecimentoLista ctx)
    {
        var compartilhados = AuditoriaEntityCatalog.GlobaisCompartilhadosConsulta;
        string? nome = null;
        string? perfil = null;

        if (row.IdPessoaAtor is uint idPessoa
            && AtorVisivelNoTenant(row, tenantId, compartilhados, ctx.PessoasComVinculoAtivoNoTenant))
        {
            ctx.NomesPessoa.TryGetValue(idPessoa, out nome);
            if (row.IdPerfilAtor is uint idPerfil)
                ctx.NomesPerfil.TryGetValue(idPerfil, out perfil);
        }

        var exporMetadadosAtor = row.IdCondominio == tenantId || nome != null;
        return new AuditoriaListaItemDto
        {
            IdAuditoria = row.IdAuditoria,
            IdCondominio = row.IdCondominio,
            Entidade = row.Entidade,
            EntidadeId = row.EntidadeId,
            EntidadeRotulo = ResolverRotuloEntidadeComContexto(row, tenantId, ctx),
            Modulo = AuditoriaEntityCatalog.ModuloDe(row.Entidade),
            TipoOperacao = row.TipoOperacao,
            Acao = row.Acao,
            IdPessoaAtor = exporMetadadosAtor ? row.IdPessoaAtor : null,
            NomeAtor = nome,
            IdVinculoAtor = exporMetadadosAtor ? row.IdVinculoAtor : null,
            IdPerfilAtor = perfil == null ? null : row.IdPerfilAtor,
            NomePerfil = perfil,
            DataHora = row.DataHora,
            Origem = row.Origem,
            Ip = exporMetadadosAtor ? row.Ip : null
        };
    }

    private static string? ResolverRotuloEntidadeComContexto(
        AuditoriaListaLinha row,
        uint tenantId,
        ListaEnriquecimentoLista ctx)
    {
        if (!TryParseEntidadeId(row.EntidadeId, out var id))
            return row.EntidadeId;

        var chave = new RotuloEntidadeChave(row.Entidade, id);
        if (row.Entidade switch
            {
                "Pessoa" or "Unidade" or "Condominio" or "PerfilAcesso" => row.IdCondominio == tenantId,
                "VeiculoTipo" or "VeiculoFabricante" or "VeiculoModelo" => true,
                _ => false
            })
        {
            if (ctx.RotulosEntidade.TryGetValue(chave, out var rotulo))
                return row.Entidade == "Unidade" ? rotulo ?? row.EntidadeId : rotulo;
        }

        return row.EntidadeId;
    }

    private static bool AtorVisivelNoTenant(
        AuditoriaListaLinha row,
        uint tenantId,
        HashSet<string> compartilhados,
        HashSet<uint> pessoasComVinculoAtivo)
    {
        if (row.IdPessoaAtor is not uint idPessoa)
            return false;
        if (row.IdCondominio == tenantId)
            return true;
        return row.IdCondominio == null
               && compartilhados.Contains(row.Entidade)
               && pessoasComVinculoAtivo.Contains(idPessoa);
    }

    private static bool TryParseEntidadeId(string entidadeId, out uint id) =>
        uint.TryParse(entidadeId.Split('|')[0], out id);

    private readonly record struct RotuloEntidadeChave(string Entidade, uint Id);

    private sealed record AuditoriaListaLinha(
        ulong IdAuditoria,
        uint? IdCondominio,
        string Entidade,
        string EntidadeId,
        TipoOperacaoAuditoria TipoOperacao,
        string Acao,
        uint? IdPessoaAtor,
        uint? IdVinculoAtor,
        uint? IdPerfilAtor,
        DateTime DataHora,
        OrigemOperacaoAuditoria Origem,
        string? Ip)
    {
        public static AuditoriaListaLinha FromEntity(AuditoriaLog row) => new(
            row.IdAuditoria,
            row.IdCondominio,
            row.Entidade,
            row.EntidadeId,
            row.TipoOperacao,
            row.Acao,
            row.IdPessoaAtor,
            row.IdVinculoAtor,
            row.IdPerfilAtor,
            row.DataHora,
            row.Origem,
            row.Ip);
    }

    private sealed record ListaEnriquecimentoLista(
        HashSet<uint> PessoasComVinculoAtivoNoTenant,
        Dictionary<uint, string?> NomesPessoa,
        Dictionary<uint, string?> NomesPerfil,
        Dictionary<RotuloEntidadeChave, string?> RotulosEntidade)
    {
        public static readonly ListaEnriquecimentoLista Vazio = new(
            new HashSet<uint>(),
            new Dictionary<uint, string?>(),
            new Dictionary<uint, string?>(),
            new Dictionary<RotuloEntidadeChave, string?>());
    }
}