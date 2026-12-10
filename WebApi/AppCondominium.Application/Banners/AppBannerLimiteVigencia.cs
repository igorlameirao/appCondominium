using AppCondominium.Domain.Banners;

namespace AppCondominium.Application.Banners;

public readonly record struct IntervaloVigencia(DateTime Inicio, DateTime? Fim);

public static class AppBannerLimiteVigencia
{
    public static bool ContaParaLimite(byte situacao) =>
        situacao is AppBannerSituacao.Agendado or AppBannerSituacao.Vigente;

    public static int PicoSimultaneidade(
        IEnumerable<IntervaloVigencia> existentes,
        IntervaloVigencia candidato,
        uint? ignorarIdBanner = null)
    {
        var eventos = new List<(DateTime Momento, int Delta)>();
        foreach (var iv in existentes)
        {
            eventos.Add((iv.Inicio, +1));
            if (iv.Fim is DateTime fim)
                eventos.Add((fim, -1));
        }

        eventos.Add((candidato.Inicio, +1));
        if (candidato.Fim is DateTime fimCand)
            eventos.Add((fimCand, -1));

        eventos.Sort(static (a, b) =>
        {
            var cmp = a.Momento.CompareTo(b.Momento);
            if (cmp != 0) return cmp;
            return a.Delta.CompareTo(b.Delta);
        });

        var atual = 0;
        var pico = 0;
        foreach (var (_, delta) in eventos)
        {
            atual += delta;
            if (atual > pico) pico = atual;
        }

        _ = ignorarIdBanner;
        return pico;
    }

    public static bool IntervalosSobrepostos(IntervaloVigencia a, IntervaloVigencia b)
    {
        var fimA = a.Fim ?? DateTime.MaxValue;
        var fimB = b.Fim ?? DateTime.MaxValue;
        return a.Inicio < fimB && b.Inicio < fimA;
    }
}