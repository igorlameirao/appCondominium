using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Meteorologia;

/// <summary>
/// Geocodificação por nome (Open-Meteo Geocoding API — uso gratuito, inclusive comercial; resultados só em cache em memória).
/// </summary>
public sealed class OpenMeteoGeocodingClient(IHttpClientFactory http, ILogger<OpenMeteoGeocodingClient> logger)
{
    private const string BaseUrl = "https://geocoding-api.open-meteo.com/v1/search";

    public async Task<(double Lat, double Lon)?> ResolverMunicipioBrAsync(
        string nomeMunicipio,
        string siglaUf,
        CancellationToken ct)
    {
        var nome = nomeMunicipio.Trim();
        var uf = siglaUf.Trim().ToUpperInvariant();
        if (nome.Length == 0 || uf.Length != 2) return null;

        var url =
            $"{BaseUrl}?name={Uri.EscapeDataString(nome)}&count=8&language=pt&format=json&countryCode=BR";
        var client = http.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(12);

        using var response = await client.GetAsync(url, ct);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("Geocoding Open-Meteo HTTP {Status} para {Municipio}/{Uf}", (int)response.StatusCode, nome, uf);
            return null;
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        if (!doc.RootElement.TryGetProperty("results", out var results) || results.ValueKind != JsonValueKind.Array)
            return null;

        double? bestScore = null;
        double bestLat = 0;
        double bestLon = 0;

        foreach (var item in results.EnumerateArray())
        {
            if (!item.TryGetProperty("latitude", out var latEl) || !item.TryGetProperty("longitude", out var lonEl))
                continue;
            var lat = latEl.GetDouble();
            var lon = lonEl.GetDouble();

            var admin1 = item.TryGetProperty("admin1", out var a1) ? a1.GetString() ?? "" : "";
            var score = item.TryGetProperty("rank", out var rankEl) ? rankEl.GetDouble() : 0;
            var name = item.TryGetProperty("name", out var nEl) ? nEl.GetString() ?? "" : "";

            var ufMatch = Admin1CorrespondeUf(admin1, uf);
            var nomeMatch = string.Equals(name, nome, StringComparison.OrdinalIgnoreCase)
                || name.Contains(nome, StringComparison.OrdinalIgnoreCase)
                || nome.Contains(name, StringComparison.OrdinalIgnoreCase);

            var composite = score + (ufMatch ? 50 : 0) + (nomeMatch ? 10 : 0);
            if (bestScore is null || composite > bestScore)
            {
                bestScore = composite;
                bestLat = lat;
                bestLon = lon;
            }
        }

        if (bestScore is null) return null;
        return (bestLat, bestLon);
    }

    private static bool Admin1CorrespondeUf(string admin1, string siglaUf)
    {
        if (admin1.Length == 0) return false;
        var normalized = admin1.Trim();
        if (normalized.Equals(siglaUf, StringComparison.OrdinalIgnoreCase)) return true;

        if (UfParaNome.TryGetValue(siglaUf, out var nomeEstado)
            && normalized.Contains(nomeEstado, StringComparison.OrdinalIgnoreCase))
            return true;

        return false;
    }

    private static readonly Dictionary<string, string> UfParaNome = new(StringComparer.OrdinalIgnoreCase)
    {
        ["AC"] = "Acre", ["AL"] = "Alagoas", ["AP"] = "Amapá", ["AM"] = "Amazonas", ["BA"] = "Bahia",
        ["CE"] = "Ceará", ["DF"] = "Distrito Federal", ["ES"] = "Espírito Santo", ["GO"] = "Goiás",
        ["MA"] = "Maranhão", ["MT"] = "Mato Grosso", ["MS"] = "Mato Grosso do Sul", ["MG"] = "Minas Gerais",
        ["PA"] = "Pará", ["PB"] = "Paraíba", ["PR"] = "Paraná", ["PE"] = "Pernambuco", ["PI"] = "Piauí",
        ["RJ"] = "Rio de Janeiro", ["RN"] = "Rio Grande do Norte", ["RS"] = "Rio Grande do Sul",
        ["RO"] = "Rondônia", ["RR"] = "Roraima", ["SC"] = "Santa Catarina", ["SP"] = "São Paulo",
        ["SE"] = "Sergipe", ["TO"] = "Tocantins",
    };
}