using Amazon;
using Amazon.SecretsManager;
using Amazon.SecretsManager.Model;
using FirebaseAdmin;
using Google.Apis.Auth.OAuth2;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AppCondominium.Infrastructure.Firebase;

public sealed class FirebaseFcmAppFactory
{
    private readonly FirebaseFcmOptions _options;
    private readonly ILogger<FirebaseFcmAppFactory> _logger;
    private readonly object _lock = new();
    private bool _initialized;
    private bool _available;

    public FirebaseFcmAppFactory(IOptions<FirebaseFcmOptions> options, ILogger<FirebaseFcmAppFactory> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public bool TryEnsureInitialized()
    {
        if (!_options.Enabled)
            return false;

        lock (_lock)
        {
            if (_initialized)
                return _available;

            _initialized = true;
            try
            {
                if (FirebaseApp.DefaultInstance is not null)
                {
                    _available = true;
                    return true;
                }

                var json = ObterCredenciaisJson();
                if (string.IsNullOrWhiteSpace(json))
                {
                    _logger.LogWarning("FCM habilitado, mas credenciais não configuradas (SecretId ou ServiceAccountJson).");
                    _available = false;
                    return false;
                }

                FirebaseApp.Create(new AppOptions
                {
                    Credential = CredentialFactory.FromJson<ServiceAccountCredential>(json).ToGoogleCredential()
                });
                _available = true;
                return true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Falha ao inicializar Firebase Admin para FCM.");
                _available = false;
                return false;
            }
        }
    }

    private string? ObterCredenciaisJson()
    {
        var inline = _options.ServiceAccountJson?.Trim();
        if (!string.IsNullOrEmpty(inline))
            return inline;

        var secretId = _options.SecretId?.Trim();
        if (string.IsNullOrEmpty(secretId))
            return null;

        try
        {
            using var client = new AmazonSecretsManagerClient(RegionEndpoint.USEast2);
            var resp = client.GetSecretValueAsync(new GetSecretValueRequest { SecretId = secretId })
                .GetAwaiter().GetResult();
            return resp.SecretString;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Não foi possível obter segredo FCM {SecretId}.", secretId);
            return null;
        }
    }
}