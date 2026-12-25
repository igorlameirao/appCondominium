namespace AppCondominium.Infrastructure.Auditing;

public sealed class AuditoriaFalhaCommitSimuladaException : Exception
{
    public AuditoriaFalhaCommitSimuladaException()
        : base("Falha simulada no commit da auditoria.")
    {
    }
}
