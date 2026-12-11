using System.Collections.Concurrent;
using AppCondominium.Application.Meteorologia;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Meteorologia;

public sealed class PrevisaoTempoService(
    AppDbContext db,
    OpenMeteoGeocodingClient geocoding,
    MetNorwayLocationForecastClient metNorway,
    IMemoryCache cache,
    ILogger<PrevisaoTempoService> logger) : IPrevisaoTempoService
{
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Gates = new();
    private static readonly TimeSpan GeocodeTtl = TimeSpan.FromDays(30);
    private static readonly TimeSpan StaleTtl = TimeSpan.FromHours(48);

    public async Task<PrevisaoTempoRespostaDto> ObterParaCondominioAsync(uint idCondominio, CancellationToken ct = default)
    {
        var local = await ResolverLocalizacaoAsync(idCondominio, ct);
        if (local is null)
        {
            return new PrevisaoTempoRespostaDto
            {
                Disponivel = false,
                MotivoIndisponivel = "Município do condomínio não cadastrado ou incompleto.",
            };
        }

        var coords = await ObterCoordenadasAsync(local, ct);
        if (coords is null)
        {
            return new PrevisaoTempoRespostaDto
            {
                Disponivel = false,
                Municipio = local.Municipio,
                SiglaUf = local.SiglaUf,
                MotivoIndisponivel = "Não foi possível determinar as coordenadas do município.",
            };
        }

        var weatherKey = ChaveWeather(coords.Value.Lat, coords.Value.Lon);
        var gate = Gates.GetOrAdd(weatherKey, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<PrevisaoTempoRespostaDto>(weatherKey, out var emCache) && emCache is not null)
                return emCache;

            return await BuscarMeteorologiaAsync(weatherKey, coords.Value.Lat, coords.Value.Lon, local, ct);
        }
        finally
        {
            gate.Release();
        }
    }

    private async Task<PrevisaoTempoRespostaDto> BuscarMeteorologiaAsync(
        string weatherKey,
        double lat,
        double lon,
        LocalCondominio local,
        CancellationToken ct)
    {
        var staleKey = $"{weatherKey}:stale";
        try
        {
            var (payload, cacheTtl, expiresUtc) = await metNorway.ConsultarAsync(lat, lon, ct);
            if (payload is null)
                return RetornarStaleOuIndisponivel(staleKey, local, "Serviço meteorológico temporariamente indisponível.");

            var agora = DateTimeOffset.UtcNow;
            var dto = new PrevisaoTempoRespostaDto
            {
                Disponivel = true,
                Municipio = local.Municipio,
                SiglaUf = local.SiglaUf,
                TemperaturaAtualC = Math.Round(payload.TemperaturaAtualC, 1),
                TemperaturaMinimaC = payload.TemperaturaMinimaC is { } mn ? Math.Round(mn, 1) : null,
                TemperaturaMaximaC = payload.TemperaturaMaximaC is { } mx ? Math.Round(mx, 1) : null,
                CodigoSimbolo = payload.CodigoSimbolo,
                PrecipitacaoProximaHoraMm = payload.PrecipitacaoProximaHoraMm is { } pmm ? Math.Round(pmm, 2) : null,
                ProbabilidadePrecipitacaoPct = payload.ProbabilidadePrecipitacaoPct is { } prob ? Math.Round(prob, 0) : null,
                AtualizadoEmUtc = agora,
                ValidoAteUtc = expiresUtc ?? agora.Add(cacheTtl),
                DadoDesatualizado = false,
            };

            cache.Set(weatherKey, dto, cacheTtl);
            cache.Set(staleKey, dto, StaleTtl);
            return dto;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or OperationCanceledException)
        {
            logger.LogWarning(ex, "Falha ao consultar MET Norway para condomínio {Id}", local.IdCondominio);
            return RetornarStaleOuIndisponivel(staleKey, local, "Serviço meteorológico temporariamente indisponível.");
        }
    }

    private PrevisaoTempoRespostaDto RetornarStaleOuIndisponivel(
        string staleKey,
        LocalCondominio local,
        string motivo)
    {
        if (cache.TryGetValue<PrevisaoTempoRespostaDto>(staleKey, out var stale) && stale is not null)
        {
            return stale with
            {
                DadoDesatualizado = true,
                MotivoIndisponivel = null,
                Disponivel = true,
                Municipio = local.Municipio ?? stale.Municipio,
                SiglaUf = local.SiglaUf ?? stale.SiglaUf,
            };
        }

        return new PrevisaoTempoRespostaDto
        {
            Disponivel = false,
            Municipio = local.Municipio,
            SiglaUf = local.SiglaUf,
            MotivoIndisponivel = motivo,
        };
    }

    private async Task<LocalCondominio?> ResolverLocalizacaoAsync(uint idCondominio, CancellationToken ct)
    {
        var row = await (
            from c in db.Condominio.AsNoTracking()
            where c.IdCondominio == idCondominio
            join e in db.Endereco.AsNoTracking() on c.IdEndereco equals e.IdEndereco into ej
            from e in ej.DefaultIfEmpty()
            join b in db.Bairro.AsNoTracking() on e.IdBairro equals b.IdBairro into bj
            from b in bj.DefaultIfEmpty()
            join m in db.Municipio.AsNoTracking() on b.CodigoIBGEMunicipio equals m.CodigoIBGEMunicipio into mj
            from m in mj.DefaultIfEmpty()
            select new LocalCondominio(
                idCondominio,
                m.Nome,
                m.SiglaUF,
                m.CodigoIBGEMunicipio)
        ).FirstOrDefaultAsync(ct);

        if (row is null || string.IsNullOrWhiteSpace(row.Municipio) || string.IsNullOrWhiteSpace(row.SiglaUf))
            return null;
        return row;
    }

    private async Task<(double Lat, double Lon)?> ObterCoordenadasAsync(LocalCondominio local, CancellationToken ct)
    {
        var geoKey = $"geo:ibge:{local.CodigoIbge ?? 0}:{local.Municipio}:{local.SiglaUf}";
        if (cache.TryGetValue<(double Lat, double Lon)>(geoKey, out var hit))
            return hit;

        var gate = Gates.GetOrAdd(geoKey, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<(double Lat, double Lon)>(geoKey, out hit))
                return hit;

            var coords = await geocoding.ResolverMunicipioBrAsync(local.Municipio!, local.SiglaUf!, ct);
            if (coords is { } c)
                cache.Set(geoKey, c, GeocodeTtl);
            return coords;
        }
        finally
        {
            gate.Release();
        }
    }

    private static string ChaveWeather(double lat, double lon) =>
        $"weather:{lat:F4}:{lon:F4}";

    private sealed record LocalCondominio(
        uint IdCondominio,
        string? Municipio,
        string? SiglaUf,
        uint? CodigoIbge);
}