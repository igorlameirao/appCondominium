namespace AppCondominium.Infrastructure.Auditing;

internal static class AuditoriaCampoRotulos
{
    private static readonly Dictionary<string, string> Entidades = new(StringComparer.Ordinal)
    {
        ["Condominio"] = "Condomínio",
        ["Unidade"] = "Unidade",
        ["Pessoa"] = "Pessoa",
        ["PessoaVinculo"] = "Vínculo",
        ["Pessoafisica"] = "Pessoa física",
        ["PessoaJuridica"] = "Pessoa jurídica",
        ["PerfilAcesso"] = "Perfil de acesso",
        ["PerfilPermissao"] = "Permissão do perfil",
        ["PessoaPermissaoExcecao"] = "Exceção de permissão",
        ["ConfiguracaoCondominio"] = "Configuração",
        ["VeiculoTipo"] = "Tipo de veículo",
        ["VeiculoFabricante"] = "Fabricante",
        ["VeiculoModelo"] = "Modelo",
        ["PermissionKey"] = "Funcionalidade",
    };

    private static readonly Dictionary<string, string> Propriedades = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Nome"] = "Nome",
        ["Descricao"] = "Descrição",
        ["Ativo"] = "Ativo",
        ["Excluido"] = "Excluído",
        ["Numero"] = "Número",
        ["Email"] = "E-mail",
        ["CPFCNPJ"] = "CPF/CNPJ",
        ["Telefone"] = "Telefone",
        ["Celular"] = "Celular",
        ["CodigoPapelVinculo"] = "Papel do vínculo",
        ["DataInicio"] = "Data de início",
        ["DataFim"] = "Data de fim",
        ["Justificativa"] = "Justificativa",
        ["CorPadrao"] = "Cor padrão",
        ["Dominio"] = "Domínio",
        ["Chave"] = "Chave",
        ["Modulo"] = "Módulo",
        ["Placa"] = "Placa",
        ["placa"] = "Placa",
        ["placaAnterior"] = "Placa anterior",
        ["placaNova"] = "Placa nova",
        ["idUnidade"] = "Unidade",
        ["idUnidadeAnterior"] = "Unidade anterior",
        ["idUnidadeNova"] = "Nova unidade",
        ["idMovimentacao"] = "Movimentação",
        ["limiteVagasUnidade"] = "Limite de vagas da unidade",
        ["veiculosPresentesUnidade"] = "Veículos presentes antes da entrada",
        ["finalidadeEntrada"] = "Finalidade da entrada",
        ["FinalidadeEntrada"] = "Finalidade da entrada",
        ["DataHoraEntrada"] = "Data/hora da entrada",
        ["DataHoraSaida"] = "Data/hora da saída",
        ["IdVeiculoMovimentacao"] = "ID da movimentação",
        ["IdPessoaEntrada"] = "Responsável pela entrada",
        ["IdPessoaSaida"] = "Responsável pela saída",
        ["IdVeiculo"] = "Veículo",
        ["Motivo"] = "Motivo",
        ["IdPessoa"] = "Pessoa",
        ["IdPessoaRelacionada"] = "Pessoa relacionada",
        ["IdUnidade"] = "Unidade",
        ["IdCondominio"] = "Condomínio",
        ["IdPerfil"] = "Perfil",
        ["IdVinculo"] = "Vínculo",
        ["IdVeiculoTipo"] = "Tipo de veículo",
        ["IdVeiculoFabricante"] = "Fabricante",
        ["IdVeiculoModelo"] = "Modelo",
        ["Responsavel"] = "Responsável",
        ["Observacao"] = "Observação",
    };

    public static string EntidadeOuProprio(string clrName) =>
        Entidades.TryGetValue(clrName, out var r) ? r : clrName;

    public static string Propriedade(string nome) =>
        Propriedades.TryGetValue(nome, out var r) ? r : nome;
}