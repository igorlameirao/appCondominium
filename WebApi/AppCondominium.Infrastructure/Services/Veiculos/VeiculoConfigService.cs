using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoConfigService(AppDbContext db) : IVeiculoConfigService
{
    public async Task<VeiculoConfigDto> ObterAsync(CancellationToken ct = default)
    {
        var tenant = db.CurrentTenantId;
        var condo = await db.Condominio.AsNoTracking().FirstAsync(c => c.IdCondominio == tenant, ct);
        var config = await db.ConfiguracaoCondominio.AsNoTracking()
            .FirstOrDefaultAsync(c => c.IdCondominio == tenant, ct);
        return new VeiculoConfigDto
        {
            ModoControleLimiteVagas = condo.ModoControleLimiteVagas,
            MensagemAlertaLimiteUnidadeVeiculo = config?.MensagemAlertaLimiteUnidadeVeiculo,
            MensagemBloqueioLimiteUnidadeVeiculo = config?.MensagemBloqueioLimiteUnidadeVeiculo,
            MensagemAlertaCapacidadeGeralVeiculo = config?.MensagemAlertaCapacidadeGeralVeiculo
        };
    }

    public Task<VeiculoConfigDto> AtualizarAsync(VeiculoConfigUpdateRequest req, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            if (!Enum.IsDefined(typeof(ModoControleLimiteVagasCodigo), req.ModoControleLimiteVagas))
                throw new ArgumentException("Modo de controle inválido.");

            var tenant = db.CurrentTenantId;
            var condo = await db.Condominio.FirstAsync(c => c.IdCondominio == tenant, ct);
            condo.ModoControleLimiteVagas = req.ModoControleLimiteVagas;

            var config = await db.ConfiguracaoCondominio.FirstOrDefaultAsync(c => c.IdCondominio == tenant, ct);
            if (config == null)
            {
                config = new Domain.Entities.ConfiguracaoCondominio { IdCondominio = tenant };
                db.ConfiguracaoCondominio.Add(config);
            }

            config.MensagemAlertaLimiteUnidadeVeiculo = Normalizar(req.MensagemAlertaLimiteUnidadeVeiculo);
            config.MensagemBloqueioLimiteUnidadeVeiculo = Normalizar(req.MensagemBloqueioLimiteUnidadeVeiculo);
            config.MensagemAlertaCapacidadeGeralVeiculo = Normalizar(req.MensagemAlertaCapacidadeGeralVeiculo);
            await db.SaveChangesAsync(ct);
            return await ObterAsync(ct);
        }, ct);

    private static string? Normalizar(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        return s.Trim();
    }
}