namespace AppCondominium.Domain.Entities;

public class VeiculoMovimentacaoHistorico
{
    public ulong IdVeiculoMovimentacao { get; set; }
    public uint IdCondominio { get; set; }
    public uint IdVeiculo { get; set; }
    public uint? IdUnidade { get; set; }
    public DateTime? DataHoraEntrada { get; set; }
    public uint? IdPessoaEntrada { get; set; }
    public byte FinalidadeEntrada { get; set; }
    public DateTime DataHoraSaida { get; set; }
    public uint? IdPessoaSaida { get; set; }

    public Veiculo? Veiculo { get; set; }
}