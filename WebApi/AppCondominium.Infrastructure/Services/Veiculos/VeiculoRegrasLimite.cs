using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

internal sealed record PendenciaAvaliacaoLimiteEntrada(
    string Codigo,
    string Mensagem,
    VeiculoAlertaLimiteUnidadeDto? AlertaLimiteUnidade = null,
    VeiculoAlertaCapacidadeGeralDto? AlertaCapacidadeGeral = null);

internal sealed class VeiculoRegrasLimite(AppDbContext db)
{
    public async Task<PendenciaAvaliacaoLimiteEntrada?> AvaliarEntradaAsync(
        Veiculo veiculo,
        byte finalidade,
        uint? idUnidadeMovimentacao,
        string placaExibicao,
        bool confirmarAlertaUnidade,
        bool confirmarAlertaCapacidade,
        bool confirmarLiberacaoExcepcional,
        CancellationToken ct)
    {
        if (!veiculo.Ativo)
        {
            return new PendenciaAvaliacaoLimiteEntrada(
                VeiculoAcessoCodigos.BloqueioInativo,
                "Veículo inativo. Utilize saída para liberar presença ou reative o cadastro.");
        }

        if (await db.VeiculoMovimentacao.AnyAsync(m => m.IdVeiculo == veiculo.IdVeiculo, ct))
        {
            return new PendenciaAvaliacaoLimiteEntrada(
                VeiculoAcessoCodigos.JaPresente,
                "Veículo já consta como presente no condomínio.");
        }

        if (VeiculoModuloSupport.FinalidadeExigeUnidade(finalidade) && idUnidadeMovimentacao is null)
            throw new ArgumentException("Informe a unidade para esta finalidade de entrada.");

        var tenant = db.CurrentTenantId;
        var condo = await db.Condominio.AsNoTracking().FirstAsync(c => c.IdCondominio == tenant, ct);
        var config = await db.ConfiguracaoCondominio.AsNoTracking()
            .FirstOrDefaultAsync(c => c.IdCondominio == tenant, ct);

        var modo = (ModoControleLimiteVagasCodigo)condo.ModoControleLimiteVagas;

        string? rotuloUnidade = null;
        int? limiteUnidade = null;
        int presentesUnidade = 0;

        if (idUnidadeMovimentacao is uint idUni)
        {
            var unidade = await db.Unidade.AsNoTracking().FirstOrDefaultAsync(u => u.IdUnidade == idUni, ct);
            limiteUnidade = unidade?.QuantidadeVagas;
            presentesUnidade = await db.VeiculoMovimentacao.CountAsync(m => m.IdUnidade == idUni, ct);
            rotuloUnidade = await VeiculoModuloSupport.RotuloUnidadeAsync(db, idUni, tenant, ct);
        }

        var valores = new Dictionary<string, string>
        {
            ["{Placa}"] = placaExibicao,
            ["{Unidade}"] = rotuloUnidade ?? string.Empty,
            ["{VeiculosPresentes}"] = presentesUnidade.ToString(),
            ["{QuantidadeVagas}"] = limiteUnidade?.ToString() ?? string.Empty,
            ["{ContagemVeiculosPresentes}"] = VeiculoMensagensPadrao.ContagemVeiculosPresentes(presentesUnidade),
            ["{ContagemVagasLimite}"] = limiteUnidade is int lu
                ? VeiculoMensagensPadrao.ContagemVagasLimite(lu)
                : string.Empty
        };

        PendenciaAvaliacaoLimiteEntrada? pendenciaUnidade = null;

        if (modo != ModoControleLimiteVagasCodigo.NaoControlar && limiteUnidade is int limiteUni)
        {
            if (presentesUnidade >= limiteUni)
            {
                if (modo == ModoControleLimiteVagasCodigo.Bloquear)
                {
                    if (!confirmarLiberacaoExcepcional)
                    {
                        var tplBloq = VeiculoMensagensPadrao.ResolverTemplate(
                            config?.MensagemBloqueioLimiteUnidadeVeiculo,
                            VeiculoMensagensPadrao.BloqueioLimiteUnidade);
                        pendenciaUnidade = new PendenciaAvaliacaoLimiteEntrada(
                            VeiculoAcessoCodigos.BloqueioUnidade,
                            VeiculoMensagensPadrao.Interpolar(tplBloq, valores));
                    }
                }
                else if (modo == ModoControleLimiteVagasCodigo.Alertar && !confirmarAlertaUnidade)
                {
                    var tplAlerta = VeiculoMensagensPadrao.ResolverTemplate(
                        config?.MensagemAlertaLimiteUnidadeVeiculo,
                        VeiculoMensagensPadrao.AlertaLimiteUnidade);
                    var mensagemPersonalizada = !string.IsNullOrWhiteSpace(config?.MensagemAlertaLimiteUnidadeVeiculo);
                    pendenciaUnidade = new PendenciaAvaliacaoLimiteEntrada(
                        VeiculoAcessoCodigos.AlertaUnidade,
                        VeiculoMensagensPadrao.Interpolar(tplAlerta, valores),
                        new VeiculoAlertaLimiteUnidadeDto
                        {
                            UnidadeRotulo = rotuloUnidade ?? string.Empty,
                            LimiteVagas = limiteUnidade,
                            VeiculosPresentesUnidade = presentesUnidade,
                            MensagemPersonalizada = mensagemPersonalizada
                        });
                }
            }
        }

        var prioridadeUnidade = idUnidadeMovimentacao is not null
            && (limiteUnidade is null || presentesUnidade < limiteUnidade.Value);

        if (prioridadeUnidade && pendenciaUnidade is null)
            return null;

        if (pendenciaUnidade is not null)
        {
            var alertaCap = await ObterAlertaCapacidadeGeralSeExcedidaAsync(
                condo, config, valores, confirmarAlertaCapacidade, ct);
            if (alertaCap is not null)
                return pendenciaUnidade with { AlertaCapacidadeGeral = alertaCap };

            return pendenciaUnidade;
        }

        if (prioridadeUnidade)
            return null;

        return await TentarPendenciaCapacidadeGeralAsync(
            condo, config, valores, confirmarAlertaCapacidade, ct);
    }

    /// <summary>
    /// Contexto visual de capacidade geral (independente do modo por unidade).
    /// Usado no modal composto e como pendência isolada (<see cref="VeiculoAcessoCodigos.AlertaCapacidade"/>).
    /// </summary>
    private async Task<VeiculoAlertaCapacidadeGeralDto?> ObterAlertaCapacidadeGeralSeExcedidaAsync(
        Condominio condo,
        ConfiguracaoCondominio? config,
        Dictionary<string, string> valores,
        bool confirmarAlertaCapacidade,
        CancellationToken ct)
    {
        if (condo.QuantidadeVagas is not int capGeral || confirmarAlertaCapacidade)
            return null;

        var presentesGeral = await db.VeiculoMovimentacao.CountAsync(ct);
        if (presentesGeral < capGeral)
            return null;

        var mensagemPersonalizada = !string.IsNullOrWhiteSpace(config?.MensagemAlertaCapacidadeGeralVeiculo);

        valores["{VeiculosPresentes}"] = presentesGeral.ToString();
        valores["{QuantidadeVagas}"] = capGeral.ToString();
        valores["{ContagemVeiculosPresentes}"] = VeiculoMensagensPadrao.ContagemPresentesGeral(presentesGeral);
        valores["{ContagemVagasLimite}"] = VeiculoMensagensPadrao.ContagemVagasLimite(capGeral);
        valores["{ContagemPresentesGeral}"] = VeiculoMensagensPadrao.ContagemPresentesGeral(presentesGeral);

        return new VeiculoAlertaCapacidadeGeralDto
        {
            CapacidadeGeral = capGeral,
            VeiculosPresentesGeral = presentesGeral,
            MensagemPersonalizada = mensagemPersonalizada
        };
    }

    private async Task<PendenciaAvaliacaoLimiteEntrada?> TentarPendenciaCapacidadeGeralAsync(
        Condominio condo,
        ConfiguracaoCondominio? config,
        Dictionary<string, string> valores,
        bool confirmarAlertaCapacidade,
        CancellationToken ct)
    {
        if (condo.QuantidadeVagas is not int _)
            return null;

        var alerta = await ObterAlertaCapacidadeGeralSeExcedidaAsync(
            condo, config, valores, confirmarAlertaCapacidade, ct);
        if (alerta is null)
            return null;

        var tplCap = VeiculoMensagensPadrao.ResolverTemplate(
            config?.MensagemAlertaCapacidadeGeralVeiculo,
            VeiculoMensagensPadrao.AlertaCapacidadeGeral);

        return new PendenciaAvaliacaoLimiteEntrada(
            VeiculoAcessoCodigos.AlertaCapacidade,
            VeiculoMensagensPadrao.Interpolar(tplCap, valores),
            AlertaCapacidadeGeral: alerta);
    }
}