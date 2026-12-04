namespace AppCondominium.Application.DTOs;

public sealed class DispositivoPushRegistrarRequest
{
    public string InstalacaoId { get; set; } = string.Empty;
    public string FcmToken { get; set; } = string.Empty;
    public string Plataforma { get; set; } = string.Empty;
}