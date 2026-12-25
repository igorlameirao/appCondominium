using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VagaService(AppDbContext db) : IVagaService
{
    public async Task<PagedResult<VagaDto>> ListarAsync(
        int page, int pageSize, uint? idUnidade, byte? status, string? codigo, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.Vaga.AsNoTracking().AsQueryable();
        if (idUnidade is uint uni) q = q.Where(v => v.IdUnidade == uni);
        if (status is byte st) q = q.Where(v => v.Status == st);
        if (!string.IsNullOrWhiteSpace(codigo))
            q = q.Where(v => v.CodigoVaga.Contains(codigo.Trim()));
        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(v => v.CodigoVaga).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var dtos = new List<VagaDto>();
        foreach (var v in items)
            dtos.Add(await MapAsync(v, ct));
        return new PagedResult<VagaDto> { Items = dtos, TotalCount = total, Page = page, PageSize = pageSize };
    }

    public async Task<VagaDto?> ObterAsync(uint idVaga, CancellationToken ct = default)
    {
        var v = await db.Vaga.AsNoTracking().FirstOrDefaultAsync(x => x.IdVaga == idVaga, ct);
        return v == null ? null : await MapAsync(v, ct);
    }

    public Task<VagaDto> CriarAsync(VagaCreateRequest req, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            Validar(req);
            await VeiculoModuloSupport.GarantirUnidadeTenantAsync(db, req.IdUnidade, ct);
            if (req.IdUnidade is uint idUnidadeVinculo)
                await VagaUnidadeVinculoValidacao.GarantirVinculoPermitidoAsync(db, idUnidadeVinculo, idVagaExcluirDaContagem: null, ct);
            var codigo = req.CodigoVaga.Trim();
            await GarantirCodigoUnicoAsync(codigo, idVagaIgnorar: null, ct);
            var tenant = db.CurrentTenantId;
            var entity = new Vaga
            {
                IdCondominio = tenant,
                CodigoVaga = codigo,
                IdUnidade = req.IdUnidade,
                Status = req.Status
            };
            db.Vaga.Add(entity);
            await SalvarComTratamentoCodigoDuplicadoAsync(codigo, ct);
            return await MapAsync(entity, ct);
        }, ct);

    public Task<VagaDto?> AtualizarAsync(uint id, VagaUpdateRequest req, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            Validar(req);
            var entity = await db.Vaga.FirstOrDefaultAsync(v => v.IdVaga == id, ct);
            if (entity == null) return null;
            await VeiculoModuloSupport.GarantirUnidadeTenantAsync(db, req.IdUnidade, ct);
            if (req.IdUnidade is uint idUnidadeVinculo)
                await VagaUnidadeVinculoValidacao.GarantirVinculoPermitidoAsync(db, idUnidadeVinculo, idVagaExcluirDaContagem: id, ct);
            var codigo = req.CodigoVaga.Trim();
            await GarantirCodigoUnicoAsync(codigo, idVagaIgnorar: id, ct);
            entity.CodigoVaga = codigo;
            entity.IdUnidade = req.IdUnidade;
            entity.Status = req.Status;
            await SalvarComTratamentoCodigoDuplicadoAsync(codigo, ct);
            return await MapAsync(entity, ct);
        }, ct);

    private static void Validar(VagaCreateRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.CodigoVaga))
            throw new ArgumentException("Informe o código da vaga.");
        if (!Enum.IsDefined(typeof(VagaStatusCodigo), req.Status))
            throw new ArgumentException("Status da vaga inválido.");
    }

    private async Task GarantirCodigoUnicoAsync(string codigo, uint? idVagaIgnorar, CancellationToken ct)
    {
        var q = db.Vaga.Where(v => v.CodigoVaga == codigo);
        if (idVagaIgnorar is uint ignorar)
            q = q.Where(v => v.IdVaga != ignorar);
        if (await q.AnyAsync(ct))
            throw new ArgumentException(VagaMensagens.CodigoDuplicado(codigo));
    }

    private async Task SalvarComTratamentoCodigoDuplicadoAsync(string codigo, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (EhViolacaoUnicidadeCodigoVaga(ex))
        {
            throw new ArgumentException(VagaMensagens.CodigoDuplicado(codigo), ex);
        }
    }

    private static bool EhViolacaoUnicidadeCodigoVaga(DbUpdateException ex)
    {
        var texto = ex.InnerException?.Message ?? ex.Message;
        return texto.Contains("uq_Vaga_Condo_Codigo", StringComparison.OrdinalIgnoreCase)
               || (texto.Contains("Duplicate entry", StringComparison.OrdinalIgnoreCase)
                   && texto.Contains("Vaga", StringComparison.OrdinalIgnoreCase));
    }

    private async Task<VagaDto> MapAsync(Vaga v, CancellationToken ct) =>
        new()
        {
            IdVaga = v.IdVaga,
            CodigoVaga = v.CodigoVaga,
            IdUnidade = v.IdUnidade,
            UnidadeRotulo = await VeiculoModuloSupport.RotuloUnidadeAsync(db, v.IdUnidade, db.CurrentTenantId, ct),
            Status = v.Status
        };
}