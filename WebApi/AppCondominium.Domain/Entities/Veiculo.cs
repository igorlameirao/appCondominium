namespace AppCondominium.Domain.Entities;

public class Veiculo
{
    public uint IdVeiculo { get; set; }
    public uint IdCondominio { get; set; }
    public uint? IdUnidade { get; set; }
    public uint IdVeiculoModelo { get; set; }
    public string Placa { get; set; } = string.Empty;
    public byte Cor { get; set; }
    public bool Ativo { get; set; } = true;

    public VeiculoModelo? Modelo { get; set; }
    public Unidade? Unidade { get; set; }
}