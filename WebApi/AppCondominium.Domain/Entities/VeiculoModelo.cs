namespace AppCondominium.Domain.Entities;

public class VeiculoModelo
{
    public uint IdVeiculoModelo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public uint IdVeiculoFabricante { get; set; }
    public uint IdVeiculoTipo { get; set; }
    public bool Excluido { get; set; }

    public VeiculoFabricante? Fabricante { get; set; }
    public VeiculoTipo? Tipo { get; set; }
}