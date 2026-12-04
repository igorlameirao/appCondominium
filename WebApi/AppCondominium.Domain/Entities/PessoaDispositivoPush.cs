namespace AppCondominium.Domain.Entities;

public class PessoaDispositivoPush
{
    public ulong? IdPessoaDispositivoPush { get; set; }
    public uint IdPessoa { get; set; }
    public string InstalacaoId { get; set; } = string.Empty;
    public string FcmToken { get; set; } = string.Empty;
    public string Plataforma { get; set; } = string.Empty;
    public string Situacao { get; set; } = PessoaDispositivoPushSituacao.Ativo;
    public DateTime DataRegistro { get; set; } = DateTime.UtcNow;
    public DateTime DataAtualizacao { get; set; } = DateTime.UtcNow;
}

public static class PessoaDispositivoPushSituacao
{
    public const string Ativo = "Ativo";
    public const string Inativo = "Inativo";
}

public static class PessoaDispositivoPushPlataforma
{
    public const string Android = "Android";
    public const string Ios = "iOS";
}