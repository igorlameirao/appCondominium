using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using System.Globalization;
using FirebaseAdmin.Messaging;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Firebase;

public sealed class FcmMessagingClient : IFcmMessagingClient
{
    private readonly FirebaseFcmAppFactory _factory;
    private readonly ILogger<FcmMessagingClient> _logger;

    public FcmMessagingClient(FirebaseFcmAppFactory factory, ILogger<FcmMessagingClient> logger)
    {
        _factory = factory;
        _logger = logger;
    }

    public bool Disponivel => _factory.TryEnsureInitialized();

    public async Task<FcmSendResult> EnviarEncomendaAsync(
        FcmEncomendaNotificationRequest request, CancellationToken ct = default)
    {
        if (!_factory.TryEnsureInitialized())
            return new FcmSendResult(false, null, false, "fcm_indisponivel");

        var (titulo, corpo) = MontarTextos(request.CodigoTipo, request.NomeMoradorDestinatarioEncomenda);
        var collapseKey = $"{request.CodigoTipo}:{request.IdGuardaEncomenda}";

        var data = new Dictionary<string, string>
        {
            ["codigoTipo"] = request.CodigoTipo,
            ["idCondominio"] = request.IdCondominio.ToString(),
            ["idGuardaEncomenda"] = request.IdGuardaEncomenda.ToString(),
        };
        if (!string.IsNullOrWhiteSpace(request.CodigoEncomenda))
            data["codigoEncomenda"] = request.CodigoEncomenda.Trim();

#pragma warning disable CS0618 // DeviceToken é o registration token FCM; Fid é Firebase Installation ID (outro identificador).
        var message = new Message
        {
            Token = request.DeviceToken,
            Notification = new Notification { Title = titulo, Body = corpo },
            Data = data,
            Android = new AndroidConfig
            {
                CollapseKey = collapseKey,
                Priority = Priority.High
            },
            Apns = new ApnsConfig
            {
                Aps = new Aps
                {
                    ThreadId = collapseKey
                }
            }
        };
#pragma warning restore CS0618

        try
        {
            var messageId = await FirebaseMessaging.DefaultInstance.SendAsync(message, ct);
            return new FcmSendResult(true, messageId, false, null);
        }
        catch (FirebaseMessagingException ex) when (TokenInvalido(ex))
        {
            return new FcmSendResult(false, null, true, ex.MessagingErrorCode.ToString());
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Falha ao enviar FCM para encomenda {IdEncomenda}", request.IdGuardaEncomenda);
            return new FcmSendResult(false, null, false, "envio_falhou");
        }
    }

    private static bool TokenInvalido(FirebaseMessagingException ex) =>
        ex.MessagingErrorCode is MessagingErrorCode.Unregistered or MessagingErrorCode.InvalidArgument;

    public async Task<FcmSendResult> EnviarChamadoAsync(FcmChamadoNotificationRequest request, CancellationToken ct = default)
    {
        if (!_factory.TryEnsureInitialized())
            return new(false, null, false, "fcm_indisponivel");

        var id = request.IdChamado.ToString(CultureInfo.InvariantCulture);
        var data = new Dictionary<string, string>
        {
            ["codigoTipo"] = request.CodigoTipo,
            ["idCondominio"] = request.IdCondominio.ToString(CultureInfo.InvariantCulture),
            ["idChamado"] = id
        };
        if (request.Protocolo is not null) data["protocolo"] = request.Protocolo;
        var titulo = NotificacaoTipoCatalogo.Obter(request.CodigoTipo)?.Descricao ?? "Atualização em chamado";
#pragma warning disable CS0618 // O cadastro guarda um registration token FCM, não um Firebase Installation ID.
        var message = new Message
        {
            Token = request.DeviceToken,
            Notification = new Notification { Title = titulo, Body = "Abra o aplicativo para consultar o chamado." },
            Data = data,
            Apns = new ApnsConfig { Aps = new Aps { ThreadId = $"CHAM-{id}" } }
        };
#pragma warning restore CS0618

        try
        {
            return new(true, await FirebaseMessaging.DefaultInstance.SendAsync(message, ct), false, null);
        }
        catch (FirebaseMessagingException ex) when (TokenInvalido(ex))
        {
            return new(false, null, true, ex.MessagingErrorCode?.ToString());
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Falha ao enviar FCM para chamado {IdChamado}", request.IdChamado);
            return new(false, null, false, "envio_falhou");
        }
    }

    private static (string Titulo, string Corpo) MontarTextos(string codigoTipo, string? nomeMoradorEncomenda)
    {
        var sufixoTitular = string.IsNullOrWhiteSpace(nomeMoradorEncomenda)
            ? string.Empty
            : $" (morador {nomeMoradorEncomenda.Trim()})";

        return codigoTipo switch
        {
            EncomendaNotificacaoTipos.Recebida => (
                "Nova encomenda",
                $"Encomenda recebida na portaria{sufixoTitular}. Toque para ver."),
            EncomendaNotificacaoTipos.Retirada => (
                "Encomenda retirada",
                $"Retirada de encomenda registrada{sufixoTitular}."),
            _ => ("AppCondominium", "Você tem uma atualização sobre uma encomenda.")
        };
    }
}