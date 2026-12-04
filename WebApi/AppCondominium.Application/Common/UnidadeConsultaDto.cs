namespace AppCondominium.Application.Common;

/// <summary>Projeção de consulta de unidade com rótulo de exibição para listas e combos.</summary>
public class UnidadeConsultaDto
{
    public uint? IdUnidade { get; set; }
    public uint? IdCondominio { get; set; }
    public uint? IdBloco { get; set; }
    public uint? Numero { get; set; }
    public uint? IdTipoUnidade { get; set; }
    public uint? IdHidrometro { get; set; }
    public string? DescricaoExibicao { get; set; }
}