namespace AppCondominium.Application.Meteorologia;

/// <summary>Previsão compacta para o painel / mobile (fonte MET Norway Locationforecast).</summary>
public sealed record PrevisaoTempoRespostaDto
{
    public bool Disponivel { get; init; }
    public string? MotivoIndisponivel { get; init; }
    public string Fonte { get; init; } = "MET Norway";
    public string? Municipio { get; init; }
    public string? SiglaUf { get; init; }
    public double? TemperaturaAtualC { get; init; }
    public double? TemperaturaMinimaC { get; init; }
    public double? TemperaturaMaximaC { get; init; }
    public string? CodigoSimbolo { get; init; }
    /// <summary>Volume previsto (mm) na próxima hora, quando o fornecedor informar — não é probabilidade.</summary>
    public double? PrecipitacaoProximaHoraMm { get; init; }
    /// <summary>Probabilidade de precipitação (%), somente quando existir no payload do fornecedor.</summary>
    public double? ProbabilidadePrecipitacaoPct { get; init; }
    public DateTimeOffset? AtualizadoEmUtc { get; init; }
    public DateTimeOffset? ValidoAteUtc { get; init; }
    public bool DadoDesatualizado { get; init; }
}