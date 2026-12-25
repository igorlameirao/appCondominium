namespace AppCondominium.Domain.Entities;

public class VeiculoMovimentacao
{
    public ulong IdVeiculoMovimentacao { get; set; }
    public uint IdCondominio { get; set; }
    public uint IdVeiculo { get; set; }
    public uint? IdUnidade { get; set; }
    public DateTime DataHoraEntrada { get; set; }
    public uint? IdPessoaEntrada { get; set; }
    public byte FinalidadeEntrada { get; set; }

    public Veiculo? Veiculo { get; set; }
}