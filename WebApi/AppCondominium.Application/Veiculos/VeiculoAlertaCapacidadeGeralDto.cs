namespace AppCondominium.Application.Veiculos;

/// <summary>Contexto visual do modal de alerta de capacidade geral do condomínio.</summary>
public sealed class VeiculoAlertaCapacidadeGeralDto
{
    public int CapacidadeGeral { get; init; }
    public int VeiculosPresentesGeral { get; init; }
    public bool MensagemPersonalizada { get; init; }
}