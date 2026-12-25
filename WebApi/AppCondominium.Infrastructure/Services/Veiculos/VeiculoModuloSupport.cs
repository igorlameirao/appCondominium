using AppCondominium.Application.Common;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

internal static class VeiculoModuloSupport
{
    public static void GarantirCor(byte cor)
    {
        if (!Enum.IsDefined(typeof(VeiculoCorCodigo), cor))
            throw new ArgumentException("Cor do veículo inválida.");
    }

    public static void GarantirFinalidade(byte finalidade)
    {
        if (!Enum.IsDefined(typeof(FinalidadeEntradaVeiculoCodigo), finalidade))
            throw new ArgumentException("Finalidade de entrada inválida.");
    }

    public static bool FinalidadeExigeUnidade(byte finalidade) =>
        finalidade is >= 1 and <= 4;

    public static async Task<string?> RotuloUnidadeAsync(AppDbContext db, uint? idUnidade, uint idCondominio, CancellationToken ct)
    {
        if (idUnidade is null) return null;
        var mapa = await RotulosUnidadeLoteAsync(db, new[] { idUnidade.Value }, ct);
        return mapa.TryGetValue(idUnidade.Value, out var rotulo) ? rotulo : null;
    }

    public static async Task<IReadOnlyDictionary<uint, string>> RotulosUnidadeLoteAsync(
        AppDbContext db, IEnumerable<uint> idsUnidade, CancellationToken ct)
    {
        var ids = idsUnidade.Distinct().ToList();
        if (ids.Count == 0)
            return new Dictionary<uint, string>();

        var unidades = await db.Unidade.AsNoTracking()
            .Where(u => ids.Contains(u.IdUnidade!.Value))
            .Select(u => new { u.IdUnidade, u.IdBloco, u.Numero })
            .ToListAsync(ct);

        var idsBloco = unidades.Where(u => u.IdBloco != null).Select(u => u.IdBloco!.Value).Distinct().ToList();
        var blocos = idsBloco.Count == 0
            ? new Dictionary<uint, string?>()
            : await db.Bloco.AsNoTracking()
                .Where(b => idsBloco.Contains(b.IdBloco!.Value))
                .ToDictionaryAsync(b => b.IdBloco!.Value, b => b.Descricao, ct);

        var map = new Dictionary<uint, string>();
        foreach (var u in unidades)
        {
            if (u.IdUnidade is not uint id) continue;
            string? bloco = u.IdBloco is uint idBloco && blocos.TryGetValue(idBloco, out var d) ? d : null;
            map[id] = UnidadeExibicao.FormatarDescricaoExibicao(bloco, u.Numero, id);
        }

        return map;
    }

    public static async Task GarantirModeloAtivoAsync(AppDbContext db, uint idModelo, CancellationToken ct)
    {
        var ok = await db.VeiculoModelo.AsNoTracking()
            .AnyAsync(m => m.IdVeiculoModelo == idModelo && !m.Excluido, ct);
        if (!ok)
            throw new ArgumentException("Modelo de veículo inválido ou inativo.");
    }

    public static async Task GarantirUnidadeTenantAsync(AppDbContext db, uint? idUnidade, CancellationToken ct)
    {
        if (idUnidade is null) return;
        if (!await db.Unidade.AsNoTracking().AnyAsync(u => u.IdUnidade == idUnidade, ct))
            throw new ArgumentException("Unidade inválida.");
    }
}