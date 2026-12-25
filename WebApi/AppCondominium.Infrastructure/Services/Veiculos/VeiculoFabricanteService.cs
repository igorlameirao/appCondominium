using AppCondominium.Application.Common;
using AppCondominium.Application.Validation;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoFabricanteService(AppDbContext db)
{
    public async Task<VeiculoFabricanteDto?> GetByIdAsync(uint id, CancellationToken ct)
    {
        var e = await db.VeiculoFabricante.AsNoTracking()
            .FirstOrDefaultAsync(f => f.IdVeiculoFabricante == id, ct);
        return e == null ? null : MapToDto(e);
    }

    public async Task<CadastroSituacaoDto> GetSituacaoAsync(string nome, CancellationToken ct)
    {
        var n = VeiculoCatalogoValidacao.NormalizarNome(nome);
        if (string.IsNullOrEmpty(n))
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Livre };

        var existing = await db.VeiculoFabricante
            .Where(f => f.Nome == n)
            .OrderBy(f => f.Excluido)
            .FirstOrDefaultAsync(ct);
        if (existing == null)
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Livre };
        if (!existing.Excluido)
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Ativo, Resumo = existing.Nome };
        return new CadastroSituacaoDto { Situacao = CadastroSituacao.Excluido, Resumo = existing.Nome };
    }

    public async Task<PagedResult<VeiculoFabricanteDto>> GetPagedAsync(
        int page, int pageSize, string? search, bool? ativo, CancellationToken ct)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.VeiculoFabricante.AsNoTracking().AsQueryable();
        if (ativo is true)
            q = q.Where(f => !f.Excluido);
        else if (ativo is false)
            q = q.Where(f => f.Excluido);
        if (!string.IsNullOrWhiteSpace(search) && search.Trim().Length >= 3)
            q = q.Where(f => f.Nome.Contains(search.Trim()));
        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(f => f.Nome).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new PagedResult<VeiculoFabricanteDto>
        {
            Items = items.Select(MapToDto).ToList(),
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<IReadOnlyList<VeiculoFabricanteDto>> ListarAtivosAsync(CancellationToken ct) =>
        await db.VeiculoFabricante.AsNoTracking().Where(f => !f.Excluido).OrderBy(f => f.Nome)
            .Select(f => MapToDto(f)).ToListAsync(ct);

    public Task<VeiculoFabricanteDto> CreateAsync(VeiculoFabricanteCreateRequest dto, CancellationToken ct) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var nome = VeiculoCatalogoValidacao.NormalizarNome(dto.Nome);
            VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Nome do fabricante", nome);

            var existing = await db.VeiculoFabricante.Where(f => f.Nome == nome).OrderBy(f => f.Excluido).FirstOrDefaultAsync(ct);
            if (existing != null && !existing.Excluido)
                throw new ArgumentException("Já existe um fabricante ativo com este nome.");

            if (existing is { Excluido: true })
            {
                if (!dto.ConfirmarRestauracao)
                    throw new ArgumentException("Existe um fabricante inativo com este nome. Confirme a restauração para continuar.");
                existing.Nome = nome;
                existing.Excluido = false;
                await VeiculoCatalogoPersistencia.SalvarAsync(
                    () => db.SaveChangesAsync(ct), "Já existe um fabricante ativo com este nome.", ct);
                return MapToDto(existing);
            }

            var created = new VeiculoFabricante { Nome = nome, Excluido = false };
            db.VeiculoFabricante.Add(created);
            await VeiculoCatalogoPersistencia.SalvarAsync(
                () => db.SaveChangesAsync(ct), "Já existe um fabricante ativo com este nome.", ct);
            return MapToDto(created);
        }, ct);

    public Task<VeiculoFabricanteDto?> UpdateAsync(uint id, VeiculoFabricanteUpdateRequest dto, CancellationToken ct) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var e = await db.VeiculoFabricante.FirstOrDefaultAsync(f => f.IdVeiculoFabricante == id, ct);
            if (e == null) return null;

            var nome = VeiculoCatalogoValidacao.NormalizarNome(dto.Nome);
            VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Nome do fabricante", nome);
            var ficaraAtivo = dto.Ativo;

            if (ficaraAtivo && await db.VeiculoFabricante.AnyAsync(
                    f => !f.Excluido && f.Nome == nome && f.IdVeiculoFabricante != id, ct))
                throw new ArgumentException("Já existe um fabricante ativo com este nome.");

            e.Nome = nome;
            e.Excluido = !ficaraAtivo;
            await VeiculoCatalogoPersistencia.SalvarAsync(
                () => db.SaveChangesAsync(ct), "Já existe um fabricante ativo com este nome.", ct);
            return MapToDto(e);
        }, ct);

    public async Task<bool> DeleteAsync(uint id, CancellationToken ct)
    {
        var e = await db.VeiculoFabricante.FirstOrDefaultAsync(f => f.IdVeiculoFabricante == id && !f.Excluido, ct);
        if (e == null) return false;
        e.Excluido = true;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static VeiculoFabricanteDto MapToDto(VeiculoFabricante e) => new()
    {
        IdVeiculoFabricante = e.IdVeiculoFabricante,
        Nome = e.Nome,
        Ativo = !e.Excluido
    };
}