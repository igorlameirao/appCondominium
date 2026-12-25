using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoCatalogoLookupService(AppDbContext db) : IVeiculoCatalogoLookupService
{
    public async Task<IReadOnlyList<VeiculoTipoLookupDto>> TiposAtivosAsync(CancellationToken ct = default) =>
        await db.VeiculoTipo.AsNoTracking().Where(t => t.Ativo).OrderBy(t => t.Nome)
            .Select(t => new VeiculoTipoLookupDto { IdVeiculoTipo = t.IdVeiculoTipo, Nome = t.Nome })
            .ToListAsync(ct);

    public async Task<IReadOnlyList<VeiculoFabricanteDto>> FabricantesAtivosAsync(CancellationToken ct = default) =>
        await db.VeiculoFabricante.AsNoTracking().Where(f => !f.Excluido).OrderBy(f => f.Nome)
            .Select(f => new VeiculoFabricanteDto
            {
                IdVeiculoFabricante = f.IdVeiculoFabricante,
                Nome = f.Nome,
                Ativo = !f.Excluido
            })
            .ToListAsync(ct);

    public async Task<IReadOnlyList<VeiculoModeloLookupDto>> ModelosAtivosAsync(
        uint? idFabricante, uint? idTipo, CancellationToken ct = default)
    {
        var q = db.VeiculoModelo.AsNoTracking().Where(m => !m.Excluido);
        if (idFabricante is uint fab) q = q.Where(m => m.IdVeiculoFabricante == fab);
        if (idTipo is uint tipo) q = q.Where(m => m.IdVeiculoTipo == tipo);
        return await q.OrderBy(m => m.Nome).Select(m => new VeiculoModeloLookupDto
        {
            IdVeiculoModelo = m.IdVeiculoModelo,
            Nome = m.Nome,
            IdVeiculoFabricante = m.IdVeiculoFabricante,
            FabricanteNome = m.Fabricante!.Nome,
            IdVeiculoTipo = m.IdVeiculoTipo,
            TipoNome = m.Tipo!.Nome
        }).ToListAsync(ct);
    }
}