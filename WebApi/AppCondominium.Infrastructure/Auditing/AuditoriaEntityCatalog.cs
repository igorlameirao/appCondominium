namespace AppCondominium.Infrastructure.Auditing;

public static class AuditoriaEntityCatalog
{
    public static readonly HashSet<string> Allowlist = new(StringComparer.Ordinal)
    {
        "Condominio",
        "Unidade",
        "Pessoa",
        "PessoaVinculo",
        "PerfilAcesso",
        "PessoaPermissaoExcecao",
        "ConfiguracaoCondominio",
        "VeiculoTipo",
        "VeiculoFabricante",
        "VeiculoModelo",
        "Veiculo",
        "Vaga",
        "PermissionKey"
    };

    public static readonly HashSet<string> Folded = new(StringComparer.Ordinal)
    {
        "Pessoafisica",
        "PessoaJuridica",
        "PerfilPermissao"
    };

    public static readonly HashSet<string> Skip = new(StringComparer.Ordinal)
    {
        "AuditoriaLog",
        "ChamadoHistorico",
        "ChamadoHistoricoArquivo",
        "EncomendaEvento",
        "EncomendaNotificacaoEmail",
        "EncomendaNotificacaoPush",
        "EncomendaNotificacaoPushDispositivo",
        "EncomendaNotificacaoEmailDestinatario",
        "EncomendaNotificacaoPushDestinatario",
        "ChamadoNotificacaoEntrega",
        "VeiculoMovimentacao",
        "VeiculoMovimentacaoHistorico"
    };

    public static readonly HashSet<string> Globais = new(StringComparer.Ordinal)
    {
        "PerfilAcesso",
        "PermissionKey",
        "PerfilPermissao",
        "VeiculoTipo",
        "VeiculoFabricante",
        "VeiculoModelo"
    };

    /// <summary>Registros globais (IdCondominio null) visíveis na consulta unificada do tenant autenticado.</summary>
    public static readonly HashSet<string> GlobaisCompartilhadosConsulta = new(StringComparer.Ordinal)
    {
        "VeiculoTipo",
        "VeiculoFabricante",
        "VeiculoModelo"
    };

    public static bool VisivelNaConsultaUnificada(uint tenantId, uint? idCondominioLog, string entidade) =>
        idCondominioLog == tenantId
        || (idCondominioLog == null && GlobaisCompartilhadosConsulta.Contains(entidade));

    public static string ModuloDe(string entidade) => entidade switch
    {
        "Condominio" or "Unidade" or "ConfiguracaoCondominio" => "Condominio",
        "Pessoa" or "PessoaVinculo" or "Pessoafisica" or "PessoaJuridica" => "Pessoas",
        "PerfilAcesso" or "PerfilPermissao" or "PessoaPermissaoExcecao" or "PermissionKey" => "Permissoes",
        "VeiculoTipo" or "VeiculoFabricante" or "VeiculoModelo" or "Veiculo" or "Vaga" => "Veiculos",
        _ => "Geral"
    };

    public static IReadOnlyList<string> EntidadesDoModulo(string modulo) =>
        Allowlist.Where(e => ModuloDe(e).Equals(modulo, StringComparison.OrdinalIgnoreCase)).ToList();

    public static bool EhGlobal(string entidade) => Globais.Contains(entidade);

    public static bool DeveCapturar(string entidade) =>
        !Skip.Contains(entidade) && (Allowlist.Contains(entidade) || Folded.Contains(entidade));
}
