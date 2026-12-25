namespace AppCondominium.Application.Veiculos;

public class VeiculoListaDto
{
    public uint IdVeiculo { get; init; }
    public string Placa { get; init; } = string.Empty;
    public uint? IdUnidade { get; init; }
    public string? UnidadeRotulo { get; init; }
    public uint IdVeiculoModelo { get; init; }
    public string ModeloNome { get; init; } = string.Empty;
    public string FabricanteNome { get; init; } = string.Empty;
    public string DescricaoModelo { get; init; } = string.Empty;
    public string TipoNome { get; init; } = string.Empty;
    public byte Cor { get; init; }
    public bool Ativo { get; init; }
    public bool Presente { get; init; }
}

public sealed class VeiculoDetalheDto : VeiculoListaDto
{
    public ulong? IdMovimentacaoAberta { get; init; }
    public DateTime? DataHoraEntrada { get; init; }
}

public sealed class VeiculoCreateRequest
{
    public string Placa { get; set; } = string.Empty;
    public uint? IdUnidade { get; set; }
    public uint IdVeiculoModelo { get; set; }
    public byte Cor { get; set; }
    public bool Ativo { get; set; } = true;
    public bool ConfirmarRestauracao { get; set; }
}

public sealed class VeiculoUpdateRequest
{
    public string Placa { get; set; } = string.Empty;
    public uint? IdUnidade { get; set; }
    public uint IdVeiculoModelo { get; set; }
    public byte Cor { get; set; }
    public bool Ativo { get; set; }
}

public sealed class VagaDto
{
    public uint IdVaga { get; init; }
    public string CodigoVaga { get; init; } = string.Empty;
    public uint? IdUnidade { get; init; }
    public string? UnidadeRotulo { get; init; }
    public byte Status { get; init; }
}

public class VagaCreateRequest
{
    public string CodigoVaga { get; set; } = string.Empty;
    public uint? IdUnidade { get; set; }
    public byte Status { get; set; } = 1;
}

public sealed class VagaUpdateRequest : VagaCreateRequest
{
}

public sealed class VeiculoConfigDto
{
    public byte ModoControleLimiteVagas { get; init; }
    public string? MensagemAlertaLimiteUnidadeVeiculo { get; init; }
    public string? MensagemBloqueioLimiteUnidadeVeiculo { get; init; }
    public string? MensagemAlertaCapacidadeGeralVeiculo { get; init; }
}

public sealed class VeiculoConfigUpdateRequest
{
    public byte ModoControleLimiteVagas { get; set; }
    public string? MensagemAlertaLimiteUnidadeVeiculo { get; set; }
    public string? MensagemBloqueioLimiteUnidadeVeiculo { get; set; }
    public string? MensagemAlertaCapacidadeGeralVeiculo { get; set; }
}

public sealed class VeiculoAcessoPesquisaDto
{
    public string Codigo { get; init; } = string.Empty;
    public string Mensagem { get; init; } = string.Empty;
    public VeiculoDetalheDto? Veiculo { get; init; }
    public bool ExigeCadastro { get; init; }
    public bool ExigeConfirmacao { get; init; }
    public VeiculoAlertaLimiteUnidadeDto? AlertaLimiteUnidade { get; init; }
    public VeiculoAlertaCapacidadeGeralDto? AlertaCapacidadeGeral { get; init; }
}

public sealed class VeiculoEntradaRequest
{
    public uint IdVeiculo { get; set; }
    public byte FinalidadeEntrada { get; set; }
    public uint? IdUnidade { get; set; }
    public bool ConfirmarAlertaUnidade { get; set; }
    public bool ConfirmarAlertaCapacidade { get; set; }
    public bool ConfirmarLiberacaoExcepcional { get; set; }
}

public sealed class VeiculoSaidaRequest
{
    public ulong IdVeiculoMovimentacao { get; set; }
}

public sealed class VeiculoSaidaAvulsaRequest
{
    public uint IdVeiculo { get; set; }
    public byte FinalidadeEntrada { get; set; }
    public uint? IdUnidade { get; set; }
    public bool ConfirmarSaidaAvulsa { get; set; }
}

public sealed class VeiculoCancelamentoRequest
{
    public string Justificativa { get; set; } = string.Empty;
}

public sealed class PresenteDto
{
    public ulong IdVeiculoMovimentacao { get; init; }
    public uint IdVeiculo { get; init; }
    public string Placa { get; init; } = string.Empty;
    public uint? IdUnidade { get; init; }
    public string? UnidadeRotulo { get; init; }
    public DateTime DataHoraEntrada { get; init; }
    public byte FinalidadeEntrada { get; init; }
    public string TipoNome { get; init; } = string.Empty;
    public string DescricaoModelo { get; init; } = string.Empty;
    public byte Cor { get; init; }
}

public sealed class VeiculoPainelDto
{
    public int PresentesTotal { get; init; }
    public int? CapacidadeGeral { get; init; }
    public byte ModoControleLimiteVagas { get; init; }
}

public sealed class VeiculoPainelOperacionalDto
{
    public VeiculoPainelDto Painel { get; init; } = new();
    public IReadOnlyList<PresenteDto> Presentes { get; init; } = Array.Empty<PresenteDto>();
}

public sealed class VeiculoHistoricoDto
{
    public ulong IdVeiculoMovimentacao { get; init; }
    public uint IdVeiculo { get; init; }
    public string Placa { get; init; } = string.Empty;
    public uint? IdUnidade { get; init; }
    public string? UnidadeRotulo { get; init; }
    public DateTime? DataHoraEntrada { get; init; }
    public DateTime DataHoraSaida { get; init; }
    public byte FinalidadeEntrada { get; init; }
    public bool SaidaAvulsa { get; init; }
    public bool PodeCancelarSaida { get; init; }
    public string TipoNome { get; init; } = string.Empty;
    public string DescricaoModelo { get; init; } = string.Empty;
    public byte? Cor { get; init; }
}

public sealed class VeiculoHistoricoDetalheDto
{
    public ulong IdVeiculoMovimentacao { get; init; }
    public uint IdVeiculo { get; init; }
    public string Placa { get; init; } = string.Empty;
    public uint? IdUnidade { get; init; }
    public string? UnidadeRotulo { get; init; }
    public DateTime? DataHoraEntrada { get; init; }
    public DateTime DataHoraSaida { get; init; }
    public byte FinalidadeEntrada { get; init; }
    public bool SaidaAvulsa { get; init; }
    public string? ResponsavelEntradaRotulo { get; init; }
    public string? ResponsavelSaidaRotulo { get; init; }
    public string TipoNome { get; init; } = string.Empty;
    public string DescricaoModelo { get; init; } = string.Empty;
    public byte? Cor { get; init; }
}

public static class VeiculoAcessoCodigos
{
    public const string Ok = "ok";
    public const string AlertaUnidade = "alerta_unidade";
    public const string BloqueioUnidade = "bloqueio_unidade";
    public const string AlertaCapacidade = "alerta_capacidade";
    public const string BloqueioInativo = "bloqueio_inativo";
    public const string JaPresente = "ja_presente";
    public const string ConfirmarSaidaAvulsa = "confirmar_saida_avulsa";
    public const string LiberacaoExcepcional = "liberacao_excepcional";
}