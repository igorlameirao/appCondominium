using System.Globalization;

namespace AppCondominium.Application.Veiculos;

/// <summary>
/// Normaliza filtros de data do histórico veicular (dia civil).
/// Início inclusivo (00:00:00); limite superior = início do dia seguinte (exclusivo).
/// DataHoraSaida/Entrada são gravadas em horário local do servidor (operação portaria).
/// </summary>
public static class VeiculoFiltroHistoricoData
{
    public const string MensagemDataInvalida = "Informe datas de saída válidas (dia/mês/ano).";
    public const string MensagemDataEntradaInvalida = "Informe datas de entrada válidas (dia/mês/ano).";
    public const string MensagemPeriodoInvertido = "A data final não pode ser anterior à data inicial.";

    /// <summary>Valida query <c>yyyy-MM-dd</c>; não inverte período silenciosamente.</summary>
    public static (bool Ok, string? Erro, DateTime? SaidaDe, DateTime? SaidaAte) TryValidarParametrosQuery(
        string? saidaDe,
        string? saidaAte) =>
        TryValidarPeriodoDiaCivil(saidaDe, saidaAte, MensagemDataInvalida);

    /// <summary>Valida query <c>yyyy-MM-dd</c> para período de entrada no histórico/presentes.</summary>
    public static (bool Ok, string? Erro, DateTime? EntradaDe, DateTime? EntradaAte) TryValidarParametrosEntradaQuery(
        string? entradaDe,
        string? entradaAte) =>
        TryValidarPeriodoDiaCivil(entradaDe, entradaAte, MensagemDataEntradaInvalida);

    private static (bool Ok, string? Erro, DateTime? De, DateTime? Ate) TryValidarPeriodoDiaCivil(
        string? de,
        string? ate,
        string mensagemDataInvalida)
    {
        var erroDe = TryParseDiaCivilObrigatorio(de, out var parseDe, mensagemDataInvalida);
        if (erroDe is not null) return (false, erroDe, null, null);
        var erroAte = TryParseDiaCivilObrigatorio(ate, out var parseAte, mensagemDataInvalida);
        if (erroAte is not null) return (false, erroAte, null, null);

        if (parseDe is not null && parseAte is not null && parseDe.Value.Date > parseAte.Value.Date)
            return (false, MensagemPeriodoInvertido, null, null);

        // `ate` como dia civil inclusivo; exclusivo do dia seguinte só em Normalizar (consultas).
        return (true, null, InicioDiaCivil(parseDe), InicioDiaCivil(parseAte));
    }

    public static DateTime? ParseDiaCivilQuery(string? valor)
    {
        TryParseDiaCivilObrigatorio(valor, out var dia);
        return dia;
    }

    private static string? TryParseDiaCivilObrigatorio(
        string? valor,
        out DateTime? dia,
        string mensagemDataInvalida = MensagemDataInvalida)
    {
        dia = null;
        if (string.IsNullOrWhiteSpace(valor)) return null;
        var trimmed = valor.Trim();
        var civil = trimmed.Length >= 10 ? trimmed[..10] : trimmed;
        if (DateOnly.TryParse(civil, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
        {
            dia = d.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
            return null;
        }

        if (DateTime.TryParse(trimmed, CultureInfo.InvariantCulture, DateTimeStyles.AssumeLocal, out var dt))
        {
            dia = DateTime.SpecifyKind(dt.Date, DateTimeKind.Unspecified);
            return null;
        }

        return mensagemDataInvalida;
    }

    public static (DateTime? SaidaDe, DateTime? SaidaAte) Normalizar(DateTime? saidaDe, DateTime? saidaAte) =>
        (InicioDiaCivil(saidaDe), LimiteSuperiorExclusivo(saidaAte));

    private static DateTime? InicioDiaCivil(DateTime? valor)
    {
        if (valor is not DateTime dt) return null;
        return DateTime.SpecifyKind(dt.Date, DateTimeKind.Unspecified);
    }

    /// <summary>Início do dia civil seguinte ao informado (comparação estrita &lt;).</summary>
    private static DateTime? LimiteSuperiorExclusivo(DateTime? valor)
    {
        if (valor is not DateTime dt) return null;
        return DateTime.SpecifyKind(dt.Date.AddDays(1), DateTimeKind.Unspecified);
    }
}