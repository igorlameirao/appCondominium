namespace AppCondominium.Domain.Entities;

public class VeiculoFabricante
{
    public uint IdVeiculoFabricante { get; set; }
    public string Nome { get; set; } = string.Empty;
    public bool Excluido { get; set; }

    public ICollection<VeiculoModelo> Modelos { get; set; } = new List<VeiculoModelo>();
}