using System.Text.Json;
using AppCondominium.Application.Common;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Auditing;

internal sealed class AuditoriaDadosFkCache
{
    private readonly Dictionary<uint, string> _pessoas = new();
    private readonly Dictionary<uint, string> _unidades = new();
    private readonly Dictionary<uint, string> _condominios = new();
    private readonly Dictionary<uint, string> _perfis = new();
    private readonly Dictionary<uint, string> _vinculos = new();
    private readonly Dictionary<uint, string> _papeis = new();
    private readonly Dictionary<uint, string> _veiculoTipos = new();
    private readonly Dictionary<uint, string> _fabricantes = new();
    private readonly Dictionary<uint, string> _modelos = new();
    private readonly Dictionary<uint, string> _veiculos = new();

    public static async Task<AuditoriaDadosFkCache> CarregarAsync(
        AppDbContext db,
        uint tenantId,
        AuditoriaDadosFkColeta coleta,
        CancellationToken ct)
    {
        var cache = new AuditoriaDadosFkCache();

        if (coleta.Pessoas.Count > 0)
        {
            var rows = await db.Pessoa.AsNoTracking()
                .Where(p => p.IdPessoa != null && coleta.Pessoas.Contains(p.IdPessoa.Value))
                .Select(p => new { Id = p.IdPessoa!.Value, p.Nome })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._pessoas[r.Id] = r.Nome ?? r.Id.ToString();
        }

        if (coleta.Unidades.Count > 0)
        {
            var ids = coleta.Unidades.ToList();
            var unidadesDb = await db.Unidade.AsNoTracking()
                .Where(u => u.IdUnidade != null && u.IdCondominio == tenantId && ids.Contains(u.IdUnidade.Value))
                .Select(u => new { Id = u.IdUnidade!.Value, u.IdBloco, u.Numero })
                .ToListAsync(ct);

            var blocoIds = unidadesDb
                .Where(u => u.IdBloco is uint)
                .Select(u => u.IdBloco!.Value)
                .Distinct()
                .ToList();
            var blocoDescricao = blocoIds.Count == 0
                ? new Dictionary<uint, string?>()
                : await db.Bloco.AsNoTracking()
                    .Where(b => b.IdBloco != null && b.IdCondominio == tenantId && blocoIds.Contains(b.IdBloco.Value))
                    .ToDictionaryAsync(b => b.IdBloco!.Value, b => b.Descricao, ct);

            var mapa = UnidadeExibicao.MapaDescricoesExibicao(unidadesDb.Select(u =>
            {
                string? bloco = null;
                if (u.IdBloco is uint idBloco && blocoDescricao.TryGetValue(idBloco, out var desc))
                    bloco = desc;
                return (u.Id, bloco, u.Numero);
            }));
            foreach (var kv in mapa)
                cache._unidades[kv.Key] = kv.Value;
        }

        if (coleta.Condominios.Count > 0)
        {
            var ids = coleta.Condominios.Where(id => id == tenantId).ToHashSet();
            if (ids.Count > 0)
            {
                var rows = await db.Condominio.AsNoTracking()
                    .Where(c => c.IdCondominio != null && ids.Contains(c.IdCondominio.Value))
                    .Select(c => new { Id = c.IdCondominio!.Value, c.Nome })
                    .ToListAsync(ct);
                foreach (var r in rows)
                    cache._condominios[r.Id] = r.Nome ?? r.Id.ToString();
            }
        }

        if (coleta.Perfis.Count > 0)
        {
            var rows = await db.PerfilAcesso.AsNoTracking()
                .Where(p => coleta.Perfis.Contains(p.IdPerfil))
                .Select(p => new { p.IdPerfil, p.Descricao })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._perfis[r.IdPerfil] = r.Descricao ?? r.IdPerfil.ToString();
        }

        if (coleta.Papeis.Count > 0)
        {
            var rows = await db.PapelVinculo.AsNoTracking()
                .Where(p => p.CodigoPapelVinculo != null && coleta.Papeis.Contains(p.CodigoPapelVinculo.Value))
                .Select(p => new { Cod = p.CodigoPapelVinculo!.Value, p.Descricao })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._papeis[r.Cod] = r.Descricao ?? r.Cod.ToString();
        }

        if (coleta.Vinculos.Count > 0)
        {
            var rows = await db.PessoaVinculo.AsNoTracking()
                .Where(v => v.IdVinculo != null && v.IdCondominio == tenantId && coleta.Vinculos.Contains(v.IdVinculo.Value))
                .Select(v => new { Id = v.IdVinculo!.Value, v.IdPessoa, v.CodigoPapelVinculo })
                .ToListAsync(ct);
            foreach (var r in rows)
            {
                var partes = new List<string>();
                if (r.IdPessoa is uint idPessoa && cache._pessoas.TryGetValue(idPessoa, out var nome))
                    partes.Add(nome);
                else if (r.IdPessoa is uint ip)
                    partes.Add($"Pessoa #{ip}");
                if (r.CodigoPapelVinculo is uint cod && cache._papeis.TryGetValue(cod, out var papel))
                    partes.Add(papel);
                cache._vinculos[r.Id] = partes.Count > 0 ? string.Join(" — ", partes) : $"Vínculo #{r.Id}";
            }
        }

        if (coleta.VeiculoTipos.Count > 0)
        {
            var rows = await db.VeiculoTipo.AsNoTracking()
                .Where(v => coleta.VeiculoTipos.Contains(v.IdVeiculoTipo))
                .Select(v => new { v.IdVeiculoTipo, v.Nome })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._veiculoTipos[r.IdVeiculoTipo] = r.Nome;
        }

        if (coleta.Fabricantes.Count > 0)
        {
            var rows = await db.VeiculoFabricante.AsNoTracking()
                .Where(v => coleta.Fabricantes.Contains(v.IdVeiculoFabricante))
                .Select(v => new { v.IdVeiculoFabricante, v.Nome })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._fabricantes[r.IdVeiculoFabricante] = r.Nome;
        }

        if (coleta.Modelos.Count > 0)
        {
            var rows = await db.VeiculoModelo.AsNoTracking()
                .Where(v => coleta.Modelos.Contains(v.IdVeiculoModelo))
                .Select(v => new { v.IdVeiculoModelo, v.Nome })
                .ToListAsync(ct);
            foreach (var r in rows)
                cache._modelos[r.IdVeiculoModelo] = r.Nome;
        }

        if (coleta.Veiculos.Count > 0)
        {
            var ids = coleta.Veiculos.ToList();
            var rows = await (
                from v in db.Veiculo.AsNoTracking()
                join m in db.VeiculoModelo.AsNoTracking() on v.IdVeiculoModelo equals m.IdVeiculoModelo
                where v.IdCondominio == tenantId && ids.Contains(v.IdVeiculo)
                select new { v.IdVeiculo, m.Nome, v.Cor }
            ).ToListAsync(ct);
            foreach (var r in rows)
                cache._veiculos[r.IdVeiculo] = MontarResumoVeiculo(r.Nome, r.Cor);
        }

        return cache;
    }

    public bool TryFormat(string nomeCampo, JsonElement el, out string? texto)
    {
        texto = null;
        if (!AuditoriaValorFormatador.TryLerUInt(el, out var id))
            return false;

        var campo = nomeCampo.Contains('.') ? nomeCampo[(nomeCampo.LastIndexOf('.') + 1)..] : nomeCampo;

        if (campo.Equals("IdPessoa", StringComparison.OrdinalIgnoreCase)
            || campo.Equals("IdPessoaRelacionada", StringComparison.OrdinalIgnoreCase)
            || campo.Equals("IdPessoaEntrada", StringComparison.OrdinalIgnoreCase)
            || campo.Equals("IdPessoaSaida", StringComparison.OrdinalIgnoreCase))
        {
            if (_pessoas.TryGetValue(id, out texto))
                return true;
            texto = $"Pessoa #{id}";
            return true;
        }

        if (campo.Equals("IdVeiculo", StringComparison.OrdinalIgnoreCase))
        {
            if (_veiculos.TryGetValue(id, out texto))
                return true;
            texto = $"Veículo #{id}";
            return true;
        }

        if (EhCampoReferenciaUnidade(campo))
        {
            if (_unidades.TryGetValue(id, out texto))
                return true;
            texto = $"#{id}";
            return true;
        }
        if (campo.Equals("IdCondominio", StringComparison.OrdinalIgnoreCase) && _condominios.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("IdPerfil", StringComparison.OrdinalIgnoreCase) && _perfis.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("IdVinculo", StringComparison.OrdinalIgnoreCase) && _vinculos.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("CodigoPapelVinculo", StringComparison.OrdinalIgnoreCase) && _papeis.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("IdVeiculoTipo", StringComparison.OrdinalIgnoreCase) && _veiculoTipos.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("IdVeiculoFabricante", StringComparison.OrdinalIgnoreCase) && _fabricantes.TryGetValue(id, out texto))
            return true;
        if (campo.Equals("IdVeiculoModelo", StringComparison.OrdinalIgnoreCase) && _modelos.TryGetValue(id, out texto))
            return true;

        return false;
    }

    internal static bool EhCampoReferenciaUnidade(string campo) =>
        campo.Equals("IdUnidade", StringComparison.OrdinalIgnoreCase)
        || campo.Equals("idUnidadeAnterior", StringComparison.OrdinalIgnoreCase)
        || campo.Equals("idUnidadeNova", StringComparison.OrdinalIgnoreCase);

    private static string MontarResumoVeiculo(string? modelo, byte cor)
    {
        var partes = new List<string>();
        if (!string.IsNullOrWhiteSpace(modelo))
            partes.Add(modelo.Trim());
        if (Enum.IsDefined(typeof(VeiculoCorCodigo), cor))
            partes.Add(((VeiculoCorCodigo)cor).ToString());
        return partes.Count > 0 ? string.Join(" — ", partes) : "";
    }
}

internal sealed class AuditoriaDadosFkColeta
{
    public HashSet<uint> Pessoas { get; } = new();
    public HashSet<uint> Unidades { get; } = new();
    public HashSet<uint> Condominios { get; } = new();
    public HashSet<uint> Perfis { get; } = new();
    public HashSet<uint> Vinculos { get; } = new();
    public HashSet<uint> Papeis { get; } = new();
    public HashSet<uint> VeiculoTipos { get; } = new();
    public HashSet<uint> Fabricantes { get; } = new();
    public HashSet<uint> Modelos { get; } = new();
    public HashSet<uint> Veiculos { get; } = new();

    public void Registrar(string nomeCampo, JsonElement valor) => RegistrarValor(nomeCampo, valor);

    private void RegistrarValor(string nomeCampo, JsonElement el)
    {
        if (el.ValueKind == JsonValueKind.Object)
        {
            foreach (var p in el.EnumerateObject())
            {
                if (string.Equals(p.Name, "de", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(p.Name, "para", StringComparison.OrdinalIgnoreCase))
                    RegistrarValor(nomeCampo, p.Value);
            }
            return;
        }

        if (!AuditoriaValorFormatador.TryLerUInt(el, out var id))
            return;

        var campo = nomeCampo.Contains('.') ? nomeCampo[(nomeCampo.LastIndexOf('.') + 1)..] : nomeCampo;
        switch (campo)
        {
            case var c when c.Equals("IdPessoa", StringComparison.OrdinalIgnoreCase)
                            || c.Equals("IdPessoaRelacionada", StringComparison.OrdinalIgnoreCase)
                            || c.Equals("IdPessoaEntrada", StringComparison.OrdinalIgnoreCase)
                            || c.Equals("IdPessoaSaida", StringComparison.OrdinalIgnoreCase):
                Pessoas.Add(id);
                break;
            case var c when c.Equals("IdVeiculo", StringComparison.OrdinalIgnoreCase):
                Veiculos.Add(id);
                break;
            case var c when AuditoriaDadosFkCache.EhCampoReferenciaUnidade(c):
                Unidades.Add(id);
                break;
            case var c when c.Equals("IdCondominio", StringComparison.OrdinalIgnoreCase):
                Condominios.Add(id);
                break;
            case var c when c.Equals("IdPerfil", StringComparison.OrdinalIgnoreCase):
                Perfis.Add(id);
                break;
            case var c when c.Equals("IdVinculo", StringComparison.OrdinalIgnoreCase):
                Vinculos.Add(id);
                break;
            case var c when c.Equals("CodigoPapelVinculo", StringComparison.OrdinalIgnoreCase):
                Papeis.Add(id);
                break;
            case var c when c.Equals("IdVeiculoTipo", StringComparison.OrdinalIgnoreCase):
                VeiculoTipos.Add(id);
                break;
            case var c when c.Equals("IdVeiculoFabricante", StringComparison.OrdinalIgnoreCase):
                Fabricantes.Add(id);
                break;
            case var c when c.Equals("IdVeiculoModelo", StringComparison.OrdinalIgnoreCase):
                Modelos.Add(id);
                break;
        }
    }
}