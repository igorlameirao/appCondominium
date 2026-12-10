namespace AppCondominium.Domain.Notificacoes;

public sealed record NotificacaoTipoDefinicao(
    string Codigo,
    string Descricao,
    string Modulo,
    int Ordem,
    bool Obrigatoria,
    bool PushDisponivel,
    bool EmailDisponivel,
    bool PadraoPush,
    bool PadraoEmail,
    /// <summary>Quando true, a categoria aparece e pode ser gravada em Minha Conta &gt; Notificações.</summary>
    bool ExibirNaPreferencia,
    /// <summary>Código consultado em PessoaPreferenciaNotificacao (pode diferir do código do evento).</summary>
    string CodigoPreferencia);

/// <summary>Catálogo de categorias de notificação (sem tabela no banco).</summary>
public static class NotificacaoTipoCatalogo
{
    public const string PreferenciaChamadoUnificada = "CHAMADO_ATUALIZACOES";

    /// <summary>Códigos antigos de preferência de Chamados, consolidados em <see cref="PreferenciaChamadoUnificada"/>.</summary>
    public static readonly string[] PreferenciasChamadoLegadas =
    [
        "CHAMADO_NOVO",
        "CHAMADO_RECEBIMENTO_CONFIRMADO",
        "CHAMADO_ATUALIZACAO_ADMIN",
        "CHAMADO_SITUACAO_ALTERADA",
        "CHAMADO_COMPLEMENTO_AUTOR",
        "CHAMADO_FINALIZADO",
        "CHAMADO_REABERTURA_SOLICITADA",
        "CHAMADO_REABERTURA_DECISAO",
        "CHAMADO_CANCELADO",
    ];

    public static readonly NotificacaoTipoDefinicao[] Todos =
    [
        Pref("ENCOMENDA_RECEBIDA", "Encomenda recebida", "Encomendas", 10, false, true, true, true, true),
        Pref("ENCOMENDA_RETIRADA", "Encomenda retirada", "Encomendas", 20, false, true, true, true, true),
        Pref("BANNER_DESTAQUES", "Banners e destaques", "Condomínio", 25, false, true, true, true, true),
        Pref(PreferenciaChamadoUnificada, "Novo chamado / Atualizações", "Chamados", 30, false, true, true, true, true),
        Evento("BANNER_DESTAQUE_PUBLICADO", "Banner em destaque", "Condomínio", 26, "BANNER_DESTAQUES"),
        Evento("CHAMADO_NOVO", "Novo chamado", "Chamados", 31),
        Evento("CHAMADO_RECEBIMENTO_CONFIRMADO", "Chamado — recebimento confirmado", "Chamados", 40),
        Evento("CHAMADO_ATUALIZACAO_ADMIN", "Chamado — atualização", "Chamados", 50),
        Evento("CHAMADO_SITUACAO_ALTERADA", "Chamado — situação alterada", "Chamados", 55),
        Evento("CHAMADO_COMPLEMENTO_AUTOR", "Chamado — complemento do autor", "Chamados", 60),
        Evento("CHAMADO_FINALIZADO", "Chamado finalizado", "Chamados", 70),
        Evento("CHAMADO_REABERTURA_SOLICITADA", "Chamado — reabertura solicitada", "Chamados", 80),
        Evento("CHAMADO_REABERTURA_DECISAO", "Chamado — decisão de reabertura", "Chamados", 90),
        Evento("CHAMADO_CANCELADO", "Chamado cancelado", "Chamados", 100),
    ];

    public static IEnumerable<NotificacaoTipoDefinicao> Preferencias =>
        Todos.Where(t => t.ExibirNaPreferencia);

    public static NotificacaoTipoDefinicao? Obter(string? codigo) =>
        Todos.FirstOrDefault(t => string.Equals(t.Codigo, codigo, StringComparison.Ordinal));

    public static NotificacaoTipoDefinicao Exigir(string codigo) =>
        Obter(codigo) ?? throw new InvalidOperationException("Tipo de notificação desconhecido.");

    public static string ResolverCodigoPreferencia(string codigoTipo)
    {
        var def = Exigir(codigoTipo);
        return def.CodigoPreferencia;
    }

    public static bool EhPreferenciaChamadoLegada(string? codigo) =>
        !string.IsNullOrWhiteSpace(codigo)
        && PreferenciasChamadoLegadas.Contains(codigo, StringComparer.Ordinal);

    private static NotificacaoTipoDefinicao Pref(
        string codigo, string descricao, string modulo, int ordem, bool obrigatoria,
        bool pushDisponivel, bool emailDisponivel, bool padraoPush, bool padraoEmail) =>
        new(codigo, descricao, modulo, ordem, obrigatoria, pushDisponivel, emailDisponivel,
            padraoPush, padraoEmail, true, codigo);

    private static NotificacaoTipoDefinicao Evento(
        string codigo, string descricao, string modulo, int ordem,
        string? codigoPreferencia = null) =>
        new(codigo, descricao, modulo, ordem, false, true, true, true, true,
            false, codigoPreferencia ?? PreferenciaChamadoUnificada);
}
