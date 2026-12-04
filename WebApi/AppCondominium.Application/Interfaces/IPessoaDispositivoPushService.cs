namespace AppCondominium.Application.Interfaces;

public interface IPessoaDispositivoPushService
{
    Task RegistrarOuAtualizarAsync(
        uint idPessoa,
        string instalacaoId,
        string fcmToken,
        string plataforma,
        CancellationToken ct = default);

    Task DesativarInstalacaoAsync(uint idPessoa, string instalacaoId, CancellationToken ct = default);
}