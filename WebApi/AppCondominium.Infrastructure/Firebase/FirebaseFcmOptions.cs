namespace AppCondominium.Infrastructure.Firebase;

public sealed class FirebaseFcmOptions
{
    public const string SectionName = "FirebaseFcm";

  public bool Enabled { get; set; }

    /// <summary>ID do segredo no AWS Secrets Manager (produção). Ex.: appcondominium/prod/firebase/fcm</summary>
    public string? SecretId { get; set; }

    /// <summary>JSON da conta de serviço (somente dev/local via User Secrets ou variável de ambiente).</summary>
    public string? ServiceAccountJson { get; set; }
}