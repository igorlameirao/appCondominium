using AppCondominium.Application.Common;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public static class UnidadeGravacaoValidacao
{
    public static async Task GarantirAsync(
        AppDbContext db,
        uint tenantId,
        Unidade entity,
        uint? idUnidadeAtual,
        CancellationToken ct)
    {
        UnidadeGravacaoRegras.Normalizar(entity);
        UnidadeGravacaoRegras.ValidarCampos(entity);

        if (entity.IdBloco is uint idBloco)
        {
            var blocoDoTenant = await db.Bloco.AsNoTracking()
                .AnyAsync(b => b.IdBloco == idBloco && b.IdCondominio == tenantId, ct);
            if (!blocoDoTenant)
                throw new ArgumentException(UnidadeGravacaoRegras.MensagemBlocoInvalido);
        }

        var duplicada = db.Unidade.AsNoTracking()
            .Where(u => u.IdCondominio == tenantId && u.Numero == entity.Numero);
        if (idUnidadeAtual is uint idAtual)
            duplicada = duplicada.Where(u => u.IdUnidade != idAtual);

        duplicada = entity.IdBloco is uint bloco
            ? duplicada.Where(u => u.IdBloco == bloco)
            : duplicada.Where(u => u.IdBloco == null);

        if (await duplicada.AnyAsync(ct))
            throw new ArgumentException(UnidadeGravacaoRegras.MensagemDuplicata(entity.IdBloco));
    }
}
