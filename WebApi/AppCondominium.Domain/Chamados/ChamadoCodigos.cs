namespace AppCondominium.Domain.Chamados;

public static class ChamadoVisibilidadeCodigos
{
    public const byte Privado = 0;
    public const byte PublicoBloco = 1;
    public const byte PublicoCondominio = 2;
}

public static class ChamadoSituacaoCodigos
{
    public const byte Aberto = 0;
    public const byte Recebido = 1;
    public const byte EmAtendimento = 2;
    public const byte Finalizado = 3;
    public const byte Cancelado = 4;
}

public static class ChamadoHistoricoTipos
{
    public const string Abertura = "ABERTURA";
    public const string RecebimentoConfirmado = "RECEBIMENTO_CONFIRMADO";
    public const string AtualizacaoAdmin = "ATUALIZACAO_ADMIN";
    public const string ComplementoAutor = "COMPLEMENTO_AUTOR";
    public const string SituacaoAlterada = "SITUACAO_ALTERADA";
    public const string VisibilidadeAlterada = "VISIBILIDADE_ALTERADA";
    public const string Finalizacao = "FINALIZACAO";
    public const string Cancelamento = "CANCELAMENTO";
    public const string ReaberturaSolicitada = "REABERTURA_SOLICITADA";
    public const string ReaberturaAprovada = "REABERTURA_APROVADA";
    public const string ReaberturaRejeitada = "REABERTURA_REJEITADA";
}

public static class ChamadoNotificacaoEntregaSituacao
{
    public const string Pendente = "Pendente";
    public const string Ignorado = "Ignorado";
    public const string Enfileirado = "Enfileirado";
    public const string Concluido = "Concluido";
    public const string Falha = "Falha";
}

public static class ChamadoNotificacaoCanal
{
    public const string Email = "Email";
    public const string Push = "Push";
}

public static class ChamadoProtocolo
{
    public static string Formatar(ulong idChamado) => $"CHAM-{idChamado}";
}