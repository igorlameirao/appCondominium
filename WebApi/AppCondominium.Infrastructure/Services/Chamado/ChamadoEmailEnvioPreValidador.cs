using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoEmailEnvioPreValidador(
    AppDbContext db, ICondominioContext tenant, IChamadoAcessoService acesso,
    IPreferenciaNotificacaoService preferencias) : IEmailEnvioPreValidador
{
    private static readonly EmailEnvioPreValidacaoResultado Permitir = new(EmailEnvioPreValidacaoAcao.Permitir, null);
    private static readonly EmailEnvioPreValidacaoResultado Cancelar = new(EmailEnvioPreValidacaoAcao.Cancelar,
        "Destinatário não está mais autorizado a receber a notificação do chamado.");

    public async Task<EmailEnvioPreValidacaoResultado> ValidarAsync(EmailQueue item, CancellationToken ct)
    {
        if (item.ChaveIdempotencia?.StartsWith("CHAM|", StringComparison.Ordinal) != true) return Permitir;
        var e = await db.ChamadoNotificacaoEntrega.IgnoreQueryFilters().AsNoTracking()
            .SingleOrDefaultAsync(e => e.ChaveIdempotencia == item.ChaveIdempotencia
                && e.Canal == ChamadoNotificacaoCanal.Email && e.IdEmailQueue == item.Id, ct);
        if (e?.IdCondominio is not uint condominio || e.IdPessoa is not uint pessoa || e.IdChamado is not ulong chamado
            || e.CodigoTipo is null || e.Situacao is not (ChamadoNotificacaoEntregaSituacao.Enfileirado
                or ChamadoNotificacaoEntregaSituacao.Falha)) return Cancelar;

        var anterior = tenant.IdCondominio;
        tenant.SetCondominio(condominio);
        try
        {
            var emailAtual = await ChamadoNotificacaoEntregaService.ObterEmailAsync(db, pessoa, ct);
            if (!await acesso.PodeReceberNotificacaoAsync(chamado, pessoa, e.CodigoTipo, ct)
                || !await preferencias.CanalAtivoAsync(pessoa, e.CodigoTipo, NotificacaoCanal.Email, ct)
                || emailAtual is null
                || !string.Equals(item.Destinatario, emailAtual, StringComparison.OrdinalIgnoreCase))
                return Cancelar;

            if (await ChamadoEmailFilaConteudo.RegravarTemplateSeLegadoAsync(db, item, e, emailAtual, ct))
                await db.SaveChangesAsync(ct);

            return Permitir;
        }
        finally
        {
            if (anterior is uint original) tenant.SetCondominio(original);
            else tenant.Clear();
        }
    }
}
