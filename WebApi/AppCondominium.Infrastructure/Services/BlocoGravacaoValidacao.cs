using AppCondominium.Application.Common;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public static class BlocoGravacaoValidacao
{
    public static async Task GarantirAsync(
        AppDbContext db,
        uint tenantId,
        Bloco entity,
        uint? idBlocoAtual,
        CancellationToken ct)
    {
        BlocoGravacaoRegras.Normalizar(entity);
        BlocoGravacaoRegras.ValidarCampos(entity);

        var existentes = await db.Bloco.AsNoTracking()
            .Where(b => b.IdCondominio == tenantId && (idBlocoAtual == null || b.IdBloco != idBlocoAtual))
            .Select(b => b.Descricao)
            .ToListAsync(ct);

        if (existentes.Any(d => BlocoGravacaoRegras.DescricoesEquivalentes(d, entity.Descricao)))
            throw new ArgumentException(BlocoGravacaoRegras.MensagemDuplicata);
    }
}
