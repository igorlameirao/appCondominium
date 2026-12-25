namespace AppCondominium.Application.Veiculos;

/// <summary>Contexto visual do modal de alerta de limite por unidade (modo Alertar).</summary>
public sealed class VeiculoAlertaLimiteUnidadeDto
{
    public string UnidadeRotulo { get; init; } = string.Empty;
    public int? LimiteVagas { get; init; }
    public int VeiculosPresentesUnidade { get; init; }
    public bool MensagemPersonalizada { get; init; }
}