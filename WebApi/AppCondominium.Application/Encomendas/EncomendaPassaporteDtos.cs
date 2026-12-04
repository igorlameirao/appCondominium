namespace AppCondominium.Application.Encomendas;

public sealed class EmitirPassaporteRetiradaRequest
{
  public List<ulong>? IdsAutorizacao { get; set; }
  public ulong? IdAutorizacao { get; set; }
  public List<ulong>? IdsGuardaEncomenda { get; set; }
  public string? NomeTerceiro { get; set; }
  public int ValidadeHoras { get; set; } = EncomendaPassaporteValidadeHorasDto.Padrao;
}

public static class EncomendaPassaporteValidadeHorasDto
{
  public const int Padrao = 24;
}

public sealed class PassaporteRetiradaEmitidoDto
{
  public ulong IdPassaporteRetirada { get; set; }
  public string Credencial { get; set; } = "";
  public DateTime DataEmissao { get; set; }
  public DateTime DataValidade { get; set; }
  public byte TipoVinculo { get; set; }
  public string? NomeTerceiroExibicao { get; set; }
  public uint IdVinculoConcedente { get; set; }
  public IReadOnlyList<PassaporteEncomendaElegivelDto> Encomendas { get; set; } = [];
}

public sealed class PassaporteRetiradaConsultaMoradorDto
{
  public ulong IdPassaporteRetirada { get; set; }
  public byte Situacao { get; set; }
  public string? Credencial { get; set; }
  public DateTime DataEmissao { get; set; }
  public DateTime DataValidade { get; set; }
  public byte TipoVinculo { get; set; }
  public string? NomeTerceiroExibicao { get; set; }
  public uint IdVinculoConcedente { get; set; }
  public IReadOnlyList<PassaporteEncomendaElegivelDto> Encomendas { get; set; } = [];
}

public sealed class PassaporteRetiradaResumoMoradorDto
{
  public ulong IdPassaporteRetirada { get; set; }
  public byte TipoVinculo { get; set; }
  public byte Situacao { get; set; }
  public DateTime DataEmissao { get; set; }
  public DateTime DataValidade { get; set; }
  public string? NomeTerceiroExibicao { get; set; }
  public int QuantidadeEncomendasElegiveis { get; set; }
  public ulong? IdAutorizacaoRetirada { get; set; }
  public IReadOnlyList<ulong> IdsGuardaEncomendaElegiveis { get; set; } = [];
}

public sealed class ValidarPassaporteRetiradaRequest
{
  public string Credencial { get; set; } = "";
}

public sealed class ValidarPassaporteRetiradaResponse
{
  public string SessaoValidacao { get; set; } = "";
  public DateTime DataExpiracaoSessao { get; set; }
  public string? NomeTerceiroExibicao { get; set; }
  public uint? IdUnidade { get; set; }
  public string? RotuloUnidade { get; set; }
  public byte TipoVinculo { get; set; }
  public IReadOnlyList<PassaporteEncomendaElegivelDto> EncomendasElegiveis { get; set; } = [];
}

public sealed class PassaporteEncomendaElegivelDto
{
  public ulong IdGuardaEncomenda { get; set; }
  public string? CodigoEncomenda { get; set; }
  public uint? IdUnidade { get; set; }
  public string? Transportadora { get; set; }
  public ulong? IdAutorizacaoRetirada { get; set; }
}

public sealed class ConfirmarRetiradaPassaporteRequest
{
  public string SessaoValidacao { get; set; } = "";
  public List<ulong> IdsGuardaEncomenda { get; set; } = [];
  public byte TipoRetirante { get; set; }
  /// <summary>Quem efetivamente retirou (pode diferir do autorizado no passaporte).</summary>
  public string? NomeRetirante { get; set; }
  public string? DocumentoRetirante { get; set; }
}

public sealed class ConfirmarRetiradaPassaporteResponse
{
  public IReadOnlyList<ulong> IdsGuardaEncomendaRetiradas { get; set; } = [];
}

public sealed class AplicarBaixaRetiradaRequest
{
  public ulong IdGuardaEncomenda { get; set; }
  public byte TipoRetirante { get; set; }
  public string? NomeRetirante { get; set; }
  public string? NomeAutorizadoReferencia { get; set; }
  public string? DocumentoRetirante { get; set; }
  public byte MetodoValidacao { get; set; }
  public ulong? IdAutorizacaoRetirada { get; set; }
  public ulong? IdPassaporteRetirada { get; set; }
  public uint IdPessoaFuncionario { get; set; }
}