namespace AppCondominium.Application.Veiculos;

public sealed class VeiculoPresentesFiltro
{
    public static readonly VeiculoPresentesFiltro Vazio = new();

    public string? Placa { get; init; }
    public uint? IdUnidade { get; init; }
    public byte? FinalidadeEntrada { get; init; }
    public DateTime? EntradaDe { get; init; }
    public DateTime? EntradaAte { get; init; }
}