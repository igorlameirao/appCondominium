namespace AppCondominium.Infrastructure.Auditing;

/// <summary>Ganchos exclusivos de teste para falha de log, commit e retry.</summary>
public static class AuditoriaTestHooks
{
    public static Func<Task>? AntesDoCommit { get; set; }
    public static Func<Task>? AntesDeGravarLog { get; set; }
    public static int FalhasCommitRestantes { get; set; }

    public static void Reset()
    {
        AntesDoCommit = null;
        AntesDeGravarLog = null;
        FalhasCommitRestantes = 0;
    }
}
