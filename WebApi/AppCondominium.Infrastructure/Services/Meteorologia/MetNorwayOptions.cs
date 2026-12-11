namespace AppCondominium.Infrastructure.Services.Meteorologia;

public sealed class MetNorwayOptions
{
    public const string SectionName = "MetNorway";

    /// <summary>User-Agent identificável exigido pela MET Norway (incluir contacto da organização).</summary>
    public string UserAgent { get; set; } = "AppCondominium/1.0 (noreply@appcondominium.local)";
}