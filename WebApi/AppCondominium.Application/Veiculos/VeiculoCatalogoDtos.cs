namespace AppCondominium.Application.Veiculos;

public sealed class VeiculoTipoDto
{
    public uint IdVeiculoTipo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public bool Ativo { get; set; }
}

public sealed class VeiculoTipoRequest
{
    public string? Nome { get; set; }
    public bool Ativo { get; set; } = true;
}

public sealed class VeiculoFabricanteDto
{
    public uint IdVeiculoFabricante { get; set; }
    public string Nome { get; set; } = string.Empty;
    public bool Ativo { get; set; }
}

public sealed class VeiculoFabricanteCreateRequest
{
    public string? Nome { get; set; }
    public bool ConfirmarRestauracao { get; set; }
}

public sealed class VeiculoFabricanteUpdateRequest
{
    public string? Nome { get; set; }
    public bool Ativo { get; set; } = true;
}

public sealed class VeiculoModeloDto
{
    public uint IdVeiculoModelo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public uint IdVeiculoFabricante { get; set; }
    public uint IdVeiculoTipo { get; set; }
    public string? VeiculoFabricanteNome { get; set; }
    public string? VeiculoTipoNome { get; set; }
    public bool Ativo { get; set; }
}

public sealed class VeiculoModeloCreateRequest
{
    public string? Nome { get; set; }
    public uint IdVeiculoFabricante { get; set; }
    public uint IdVeiculoTipo { get; set; }
    public bool ConfirmarRestauracao { get; set; }
}

public sealed class VeiculoModeloUpdateRequest
{
    public string? Nome { get; set; }
    public uint IdVeiculoFabricante { get; set; }
    public uint IdVeiculoTipo { get; set; }
    public bool Ativo { get; set; } = true;
}

public enum CadastroSituacao
{
    Livre,
    Ativo,
    Excluido
}

public sealed class CadastroSituacaoDto
{
    public CadastroSituacao Situacao { get; set; }
    public string? Resumo { get; set; }
}