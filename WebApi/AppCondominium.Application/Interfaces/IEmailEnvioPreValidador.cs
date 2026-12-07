using AppCondominium.Domain.Entities;

namespace AppCondominium.Application.Interfaces;

public enum EmailEnvioPreValidacaoAcao
{
    Permitir,
    Cancelar
}

public sealed record EmailEnvioPreValidacaoResultado(
    EmailEnvioPreValidacaoAcao Acao,
    string? Motivo);

public interface IEmailEnvioPreValidador
{
    Task<EmailEnvioPreValidacaoResultado> ValidarAsync(EmailQueue item, CancellationToken ct);
}