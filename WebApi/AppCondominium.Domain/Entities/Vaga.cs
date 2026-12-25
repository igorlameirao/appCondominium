namespace AppCondominium.Domain.Entities;

public class Vaga
{
    public uint IdVaga { get; set; }
    public uint IdCondominio { get; set; }
    public string CodigoVaga { get; set; } = string.Empty;
    public uint? IdUnidade { get; set; }
    public byte Status { get; set; } = 1;

    public Unidade? Unidade { get; set; }
}