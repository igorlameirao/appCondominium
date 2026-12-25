namespace AppCondominium.Domain.Entities;

public class VeiculoTipo
{
    public uint IdVeiculoTipo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public bool Ativo { get; set; } = true;

    public ICollection<VeiculoModelo> Modelos { get; set; } = new List<VeiculoModelo>();
}