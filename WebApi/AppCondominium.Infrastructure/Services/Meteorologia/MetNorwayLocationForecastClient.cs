using System.Net;
using System.Text.Json;
using Microsoft.Extensions.Logging;
namespace AppCondominium.Infrastructure.Services.Meteorologia;

public sealed record MetNorwayForecastPayload(
    double TemperaturaAtualC,
    string CodigoSimbolo,
    double? TemperaturaMinimaC,
    double? TemperaturaMaximaC,
    double? PrecipitacaoProximaHoraMm,
    double? ProbabilidadePrecipitacaoPct,
    DateTimeOffset SerieInicioUtc);

public sealed class MetNorwayLocationForecastClient(
    IHttpClientFactory http,
    ILogger<MetNorwayLocationForecastClient> logger)
{
    public async Task<(MetNorwayForecastPayload? Payload, TimeSpan CacheTtl, DateTimeOffset? ExpiresUtc)> ConsultarAsync(
        double lat,
        double lon,
        CancellationToken ct)
    {
        var latStr = lat.ToString("F4", System.Globalization.CultureInfo.InvariantCulture);
        var lonStr = lon.ToString("F4", System.Globalization.CultureInfo.InvariantCulture);
        var url =
            $"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={latStr}&lon={lonStr}";

        var client = http.CreateClient("MetNorway");
        client.Timeout = TimeSpan.FromSeconds(15);

        using var response = await client.GetAsync(url, ct);
        var cacheTtl = ResolverCacheTtl(response);
        DateTimeOffset? expires = response.Headers.Date is { } d
            ? d.Add(cacheTtl)
            : null;

        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("MET Norway HTTP {Status} lat={Lat} lon={Lon}", (int)response.StatusCode, lat, lon);
            return (null, cacheTtl, expires);
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        var payload = MetNorwayForecastParser.Extrair(doc);
        return (payload, cacheTtl, expires);
    }

    private static TimeSpan ResolverCacheTtl(HttpResponseMessage response)
    {
        var maxAge = response.Headers.CacheControl?.MaxAge;
        if (maxAge is { } age && age > TimeSpan.Zero)
            return TimeSpan.FromSeconds(Math.Min(age.TotalSeconds, 3600));

        if (response.Headers.TryGetValues("Expires", out var expValues)
            && DateTimeOffset.TryParse(expValues.FirstOrDefault(), out var exp)
            && response.Headers.Date is { } date)
        {
            var delta = exp - date;
            if (delta > TimeSpan.Zero)
                return TimeSpan.FromSeconds(Math.Min(delta.TotalSeconds, 3600));
        }

        return TimeSpan.FromMinutes(30);
    }
}

internal static class MetNorwayForecastParser
{
    private static readonly TimeZoneInfo FusoBrasil = ResolverFusoBrasil();

    public static MetNorwayForecastPayload? Extrair(JsonDocument doc)
    {
        if (!doc.RootElement.TryGetProperty("properties", out var props)
            || !props.TryGetProperty("timeseries", out var series)
            || series.ValueKind != JsonValueKind.Array)
            return null;

        var entries = series.EnumerateArray().ToList();
        if (entries.Count == 0) return null;

        var hoje = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoBrasil).Date;

        double? atual = null;
        string? simbolo = null;
        double? precipMm = null;
        double? probPct = null;
        DateTimeOffset? primeiroInstante = null;

        var tempsHoje = new List<double>();

        foreach (var entry in entries)
        {
            if (!entry.TryGetProperty("time", out var timeEl)
                || !DateTimeOffset.TryParse(timeEl.GetString(), out var instante))
                continue;

            primeiroInstante ??= instante;
            var local = TimeZoneInfo.ConvertTime(instante, FusoBrasil).Date;
            if (local == hoje && entry.TryGetProperty("data", out var data))
            {
                if (data.TryGetProperty("instant", out var instant)
                    && instant.TryGetProperty("details", out var details)
                    && details.TryGetProperty("air_temperature", out var tempEl))
                    tempsHoje.Add(tempEl.GetDouble());
            }

            if (atual is null
                && entry.TryGetProperty("data", out var data0)
                && data0.TryGetProperty("instant", out var instant0)
                && instant0.TryGetProperty("details", out var det0)
                && det0.TryGetProperty("air_temperature", out var t0))
            {
                atual = t0.GetDouble();
                simbolo = LerSimbolo(data0) ?? simbolo;
                precipMm ??= LerPrecipitacaoMm(data0);
                probPct ??= LerProbabilidade(data0);
            }
        }

        if (atual is null) return null;

        double? min = tempsHoje.Count > 0 ? tempsHoje.Min() : atual;
        double? max = tempsHoje.Count > 0 ? tempsHoje.Max() : atual;

        return new MetNorwayForecastPayload(
            atual.Value,
            simbolo ?? "cloudy",
            min,
            max,
            precipMm,
            probPct,
            primeiroInstante ?? DateTimeOffset.UtcNow);
    }

    private static string? LerSimbolo(JsonElement data)
    {
        foreach (var bloco in new[] { "next_1_hours", "next_6_hours", "next_12_hours" })
        {
            if (data.TryGetProperty(bloco, out var next)
                && next.TryGetProperty("summary", out var summary)
                && summary.TryGetProperty("symbol_code", out var sym))
                return sym.GetString();
        }
        return null;
    }

    private static double? LerPrecipitacaoMm(JsonElement data)
    {
        if (data.TryGetProperty("next_1_hours", out var next)
            && next.TryGetProperty("details", out var details)
            && details.TryGetProperty("precipitation_amount", out var mm))
            return mm.GetDouble();
        return null;
    }

    private static double? LerProbabilidade(JsonElement data)
    {
        foreach (var bloco in new[] { "next_1_hours", "next_6_hours", "next_12_hours" })
        {
            if (!data.TryGetProperty(bloco, out var next)
                || !next.TryGetProperty("details", out var details))
                continue;
            if (details.TryGetProperty("probability_of_precipitation", out var p))
                return p.GetDouble();
        }
        return null;
    }

    private static TimeZoneInfo ResolverFusoBrasil()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("E. South America Standard Time");
        }
    }
}