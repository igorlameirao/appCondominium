using AppCondominium.Application.Common;
using AppCondominium.Application.Validation;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoModeloService(AppDbContext db)
{
    public async Task<VeiculoModeloDto?> GetByIdAsync(uint id, CancellationToken ct)
    {
        var e = await BaseDetalheQuery().FirstOrDefaultAsync(m => m.IdVeiculoModelo == id, ct);
        return e == null ? null : MapToDto(e);
    }

    public async Task<CadastroSituacaoDto> GetSituacaoAsync(string nome, uint idFabricante, CancellationToken ct)
    {
        var n = VeiculoCatalogoValidacao.NormalizarNome(nome);
        if (string.IsNullOrEmpty(n) || idFabricante == 0)
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Livre };

        var existing = await db.VeiculoModelo
            .Where(m => m.IdVeiculoFabricante == idFabricante && m.Nome == n)
            .OrderBy(m => m.Excluido)
            .FirstOrDefaultAsync(ct);
        if (existing == null)
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Livre };
        if (!existing.Excluido)
            return new CadastroSituacaoDto { Situacao = CadastroSituacao.Ativo, Resumo = existing.Nome };
        return new CadastroSituacaoDto { Situacao = CadastroSituacao.Excluido, Resumo = existing.Nome };
    }

    public async Task<PagedResult<VeiculoModeloDto>> GetPagedAsync(
        int page, int pageSize, string? search, uint? idFabricante, uint? idTipo, bool? ativo, CancellationToken ct)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = BaseDetalheQuery();
        if (ativo is true)
            q = q.Where(m => !m.Excluido);
        else if (ativo is false)
            q = q.Where(m => m.Excluido);
        if (!string.IsNullOrWhiteSpace(search) && search.Trim().Length >= 3)
            q = q.Where(m => m.Nome.Contains(search.Trim()));
        if (idFabricante is > 0)
            q = q.Where(m => m.IdVeiculoFabricante == idFabricante);
        if (idTipo is > 0)
            q = q.Where(m => m.IdVeiculoTipo == idTipo);
        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(m => m.Fabricante!.Nome).ThenBy(m => m.Nome)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new PagedResult<VeiculoModeloDto>
        {
            Items = items.Select(MapToDto).ToList(),
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<VeiculoModeloDto> CreateAsync(VeiculoModeloCreateRequest dto, CancellationToken ct)
    {
        var id = await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var nome = VeiculoCatalogoValidacao.NormalizarNome(dto.Nome);
            VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Modelo", nome);
            await GarantirFabricanteETipoAtivosAsync(dto.IdVeiculoFabricante, dto.IdVeiculoTipo, ct);

            if (await ExisteOutroAtivoComMesmoNomeAsync(dto.IdVeiculoFabricante, nome, null, ct))
                throw new ArgumentException("Já existe um modelo ativo com este nome para o fabricante selecionado.");

            var existing = await db.VeiculoModelo
                .Where(m => m.IdVeiculoFabricante == dto.IdVeiculoFabricante && m.Nome == nome)
                .OrderBy(m => m.Excluido)
                .FirstOrDefaultAsync(ct);
            if (existing is { Excluido: true })
            {
                if (!dto.ConfirmarRestauracao)
                    throw new ArgumentException("Existe um modelo inativo com este nome para o fabricante. Confirme a restauração para continuar.");
                existing.Nome = nome;
                existing.IdVeiculoFabricante = dto.IdVeiculoFabricante;
                existing.IdVeiculoTipo = dto.IdVeiculoTipo;
                existing.Excluido = false;
                await VeiculoCatalogoPersistencia.SalvarAsync(
                    () => db.SaveChangesAsync(ct),
                    "Já existe um modelo ativo com este nome para o fabricante selecionado.",
                    ct);
                return existing.IdVeiculoModelo;
            }

            var created = new VeiculoModelo
            {
                Nome = nome,
                IdVeiculoFabricante = dto.IdVeiculoFabricante,
                IdVeiculoTipo = dto.IdVeiculoTipo,
                Excluido = false
            };
            db.VeiculoModelo.Add(created);
            await VeiculoCatalogoPersistencia.SalvarAsync(
                () => db.SaveChangesAsync(ct),
                "Já existe um modelo ativo com este nome para o fabricante selecionado.",
                ct);
            return created.IdVeiculoModelo;
        }, ct);

        return (await GetByIdAsync(id, ct))!;
    }

    public async Task<VeiculoModeloDto?> UpdateAsync(uint id, VeiculoModeloUpdateRequest dto, CancellationToken ct)
    {
        var updatedId = await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var e = await db.VeiculoModelo.FirstOrDefaultAsync(m => m.IdVeiculoModelo == id, ct);
            if (e == null) return (uint?)null;

            var nome = VeiculoCatalogoValidacao.NormalizarNome(dto.Nome);
            VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Modelo", nome);
            if (dto.IdVeiculoTipo == 0)
                throw new ArgumentException("Tipo de veículo é obrigatório.");
            if (dto.IdVeiculoFabricante == 0)
                throw new ArgumentException("Fabricante é obrigatório.");

            var ficaraAtivo = dto.Ativo;
            if (ficaraAtivo)
            {
                await GarantirFabricanteETipoAtivosAsync(dto.IdVeiculoFabricante, dto.IdVeiculoTipo, ct);
                if (await ExisteOutroAtivoComMesmoNomeAsync(dto.IdVeiculoFabricante, nome, id, ct))
                    throw new ArgumentException("Já existe um modelo ativo com este nome para o fabricante selecionado.");
            }

            e.Nome = nome;
            e.IdVeiculoFabricante = dto.IdVeiculoFabricante;
            e.IdVeiculoTipo = dto.IdVeiculoTipo;
            e.Excluido = !ficaraAtivo;
            await VeiculoCatalogoPersistencia.SalvarAsync(
                () => db.SaveChangesAsync(ct),
                "Já existe um modelo ativo com este nome para o fabricante selecionado.",
                ct);
            return id;
        }, ct);

        return updatedId == null ? null : await GetByIdAsync(updatedId.Value, ct);
    }

    public async Task<bool> DeleteAsync(uint id, CancellationToken ct)
    {
        var e = await db.VeiculoModelo.FirstOrDefaultAsync(m => m.IdVeiculoModelo == id && !m.Excluido, ct);
        if (e == null) return false;
        e.Excluido = true;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private async Task GarantirFabricanteETipoAtivosAsync(uint idFabricante, uint idTipo, CancellationToken ct)
    {
        if (!await db.VeiculoFabricante.AnyAsync(f => f.IdVeiculoFabricante == idFabricante && !f.Excluido, ct))
            throw new ArgumentException("Fabricante inválido ou inativo.");
        if (!await db.VeiculoTipo.AnyAsync(t => t.IdVeiculoTipo == idTipo && t.Ativo, ct))
            throw new ArgumentException("Tipo de veículo inválido ou inativo.");
    }

    private IQueryable<VeiculoModelo> BaseDetalheQuery() =>
        db.VeiculoModelo.AsNoTracking()
            .Include(m => m.Fabricante)
            .Include(m => m.Tipo);

    private Task<bool> ExisteOutroAtivoComMesmoNomeAsync(uint idFabricante, string nome, uint? exceptId, CancellationToken ct) =>
        db.VeiculoModelo.AnyAsync(m =>
            !m.Excluido
            && m.IdVeiculoFabricante == idFabricante
            && m.Nome == nome
            && (exceptId == null || m.IdVeiculoModelo != exceptId), ct);

    private static VeiculoModeloDto MapToDto(VeiculoModelo e) => new()
    {
        IdVeiculoModelo = e.IdVeiculoModelo,
        Nome = e.Nome,
        IdVeiculoFabricante = e.IdVeiculoFabricante,
        IdVeiculoTipo = e.IdVeiculoTipo,
        VeiculoFabricanteNome = e.Fabricante?.Nome,
        VeiculoTipoNome = e.Tipo?.Nome,
        Ativo = !e.Excluido
    };
}