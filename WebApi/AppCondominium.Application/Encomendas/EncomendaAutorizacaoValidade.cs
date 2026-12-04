namespace AppCondominium.Application.Encomendas;

/// <summary>
/// Validade de autorização permanente: o dia escolhido é o último dia civil vigente (até 23:59:59.999 UTC nesse dia).
/// Não há fuso por condomínio na base; a data civil vem dos componentes Year/Month/Day do payload, sem conversão de offset.
/// </summary>
public static class EncomendaAutorizacaoValidade
{
    public static DateTime? NormalizarFimDoUltimoDia(DateTime? entrada)
    {
        if (entrada is null) return null;
        var d = entrada.Value;
        return new DateTime(d.Year, d.Month, d.Day, 23, 59, 59, 999, DateTimeKind.Utc);
    }

    /// <summary>Rejeita apenas dias civis anteriores ao dia civil UTC atual.</summary>
    public static bool DataTerminoAntesDeHoje(DateTime? entrada)
    {
        var fim = NormalizarFimDoUltimoDia(entrada);
        if (fim is null) return false;
        var hojeCivilUtc = DateTime.UtcNow.Date;
        return fim.Value.Date < hojeCivilUtc;
    }

    public static bool ExpiradaEm(DateTime? dataValidadeArmazenada, DateTime agoraUtc)
        => dataValidadeArmazenada is DateTime fim && fim < agoraUtc;
}