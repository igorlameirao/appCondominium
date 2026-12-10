using System.Text.Json;

namespace AppCondominium.Infrastructure.Services.Banner;

/// <summary>Colunas MySQL <c>json</c> exigem documento JSON válido; URLs e rotas chegam como texto simples na API.</summary>
internal static class AppBannerCampoJson
{
    public static string? ParaColunaJson(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor))
            return null;
        var t = valor.Trim();
        if (DocumentoJsonValido(t))
            return t;
        return JsonSerializer.Serialize(t);
    }

    public static string? ParaLeituraApi(string? armazenado)
    {
        if (string.IsNullOrWhiteSpace(armazenado))
            return armazenado;
        try
        {
            using var doc = JsonDocument.Parse(armazenado);
            if (doc.RootElement.ValueKind == JsonValueKind.String)
                return doc.RootElement.GetString();
        }
        catch (JsonException)
        {
            // legado ou valor inválido — devolver como está
        }

        return armazenado;
    }

    private static bool DocumentoJsonValido(string texto)
    {
        try
        {
            using var doc = JsonDocument.Parse(texto);
            _ = doc.RootElement.ValueKind;
            return true;
        }
        catch (JsonException)
        {
            return false;
        }
    }
}