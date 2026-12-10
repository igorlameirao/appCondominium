using System.Text.Json;

namespace AppCondominium.Application.Banners;

public sealed record SegmentacaoPublico(IReadOnlyList<uint> Papeis, IReadOnlyList<uint> Perfis);

public static class AppBannerSegmentacao
{
    public static bool TryParsear(
        bool segmentacaoAtiva,
        string? papeisJson,
        string? perfisJson,
        out SegmentacaoPublico? segmentacao,
        out string? erro)
    {
        segmentacao = null;
        erro = null;
        if (!segmentacaoAtiva)
        {
            segmentacao = new SegmentacaoPublico([], []);
            return true;
        }

        var papeis = LerUints(papeisJson, out var errP);
        if (errP is not null) { erro = errP; return false; }
        var perfis = LerUints(perfisJson, out var errF);
        if (errF is not null) { erro = errF; return false; }

        if (papeis.Count == 0 && perfis.Count == 0)
        {
            erro = "Segmentação ativa exige ao menos um papel ou perfil válido.";
            return false;
        }

        segmentacao = new SegmentacaoPublico(papeis, perfis);
        return true;
    }

    public static bool PessoaElegivel(
        SegmentacaoPublico segmentacao,
        bool segmentacaoAtiva,
        uint? codigoPapelVinculo,
        uint? idPerfil)
    {
        if (!segmentacaoAtiva)
            return true;

        var okPapel = segmentacao.Papeis.Count == 0
            || (codigoPapelVinculo is uint papel && segmentacao.Papeis.Contains(papel));
        var okPerfil = segmentacao.Perfis.Count == 0
            || (idPerfil is uint perfil && segmentacao.Perfis.Contains(perfil));
        return okPapel && okPerfil;
    }

    private static List<uint> LerUints(string? json, out string? erro)
    {
        erro = null;
        if (string.IsNullOrWhiteSpace(json))
            return [];

        try
        {
            var raw = JsonSerializer.Deserialize<JsonElement>(json);
            if (raw.ValueKind != JsonValueKind.Array)
            {
                erro = "JSON de público-alvo deve ser um array.";
                return [];
            }

            var lista = new List<uint>();
            foreach (var item in raw.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.Number && item.TryGetUInt32(out var n) && n > 0)
                    lista.Add(n);
                else
                {
                    erro = "Público-alvo contém identificador inválido.";
                    return [];
                }
            }

            return lista.Distinct().ToList();
        }
        catch (JsonException)
        {
            erro = "JSON de público-alvo inválido.";
            return [];
        }
    }
}