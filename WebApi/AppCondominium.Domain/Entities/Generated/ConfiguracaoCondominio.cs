namespace AppCondominium.Domain.Entities;

public class ConfiguracaoCondominio
{
    public uint? IdConfiguracao { get; set; }
    public uint? IdCondominio { get; set; }
    public string? CorPadrao { get; set; }
    public int? RetencaoHistoricoEncomendasMeses { get; set; }
    public int? RetencaoFotosEncomendasMeses { get; set; }
    public string? MensagemAlertaLimiteUnidadeVeiculo { get; set; }
    public string? MensagemBloqueioLimiteUnidadeVeiculo { get; set; }
    public string? MensagemAlertaCapacidadeGeralVeiculo { get; set; }
}