using System.Net;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Services.Email;

namespace AppCondominium.Infrastructure.Services.Chamado;

/// <summary>E-mails de Chamados com o mesmo layout transacional de Encomendas e recuperação de senha.</summary>
internal static class ChamadoEmailTemplate
{
    private const string AvisoPrivacidadeHtml =
        "Por privacidade, o assunto, a descrição e demais detalhes do chamado <strong>não</strong> são enviados neste e-mail. Consulte a seção <strong>Chamados</strong> no AppCondominium com sua conta.";

    private const string AvisoPrivacidadeTexto =
        "Por privacidade, o conteúdo do chamado não é enviado por e-mail. Consulte a seção Chamados no AppCondominium com sua conta.";

    public static (string Html, string Texto, string Assunto) Movimentacao(
        string nomeDestinatario,
        string nomeCondominio,
        string protocolo,
        string codigoTipo)
    {
        var evento = NotificacaoTipoCatalogo.Exigir(codigoTipo);
        var (titulo, icone, frase) = ResolverApresentacao(codigoTipo, evento.Descricao);

        var nomeEsc = WebUtility.HtmlEncode(nomeDestinatario.Trim());
        var condoEsc = WebUtility.HtmlEncode(nomeCondominio.Trim());
        var protocoloEsc = WebUtility.HtmlEncode(protocolo);
        var eventoEsc = WebUtility.HtmlEncode(evento.Descricao);

        var corpo = $"""
            <p style="margin:0 0 12px;">Olá, <strong>{nomeEsc}</strong>.</p>
            <p style="margin:0;">{frase}</p>
            """;

        var blocoInfo = $"""
            Protocolo: <strong>{protocoloEsc}</strong><br/>
            Condomínio: <strong>{condoEsc}</strong><br/>
            Tipo de notificação: <strong>{eventoEsc}</strong>
            """;

        var html = TransactionalEmailLayout.MontarHtml(new TransactionalEmailLayout.Conteudo
        {
            Titulo = titulo,
            CorpoHtml = corpo,
            BlocoInformativoHtml = blocoInfo,
            AvisoSegurancaHtml = AvisoPrivacidadeHtml,
            IconeDestaque = icone,
            LogoUrl = TransactionalEmailLayout.LogoPadraoHttps
        });

        var texto = $"""
            Olá, {nomeDestinatario.Trim()}.

            {titulo} — AppCondominium

            {StripHtmlFrase(frase)}

            Protocolo: {protocolo}
            Condomínio: {nomeCondominio.Trim()}
            Tipo de notificação: {evento.Descricao}

            {AvisoPrivacidadeTexto}

            AppCondominium — mensagem automática.
            """;

        var assunto = $"{evento.Descricao} — {protocolo} — AppCondominium";
        return (html, texto, assunto);
    }

    internal static (string Titulo, string Icone, string Frase) ResolverApresentacao(string codigoTipo, string descricaoEvento)
    {
        var titulo = descricaoEvento;
        return codigoTipo switch
        {
            "CHAMADO_NOVO" => (titulo, "&#128276;",
                "Foi registrado um novo chamado no seu condomínio. Acesse o aplicativo para acompanhar conforme suas permissões."),
            "CHAMADO_RECEBIMENTO_CONFIRMADO" => (titulo, "&#9989;",
                "O recebimento de um chamado foi confirmado pela administração. Consulte os detalhes no aplicativo."),
            "CHAMADO_ATUALIZACAO_ADMIN" => (titulo, "&#128221;",
                "Há uma nova atualização da administração em um chamado. Consulte os detalhes no aplicativo."),
            "CHAMADO_SITUACAO_ALTERADA" => (titulo, "&#128260;",
                "A situação de um chamado foi alterada. Consulte os detalhes no aplicativo."),
            "CHAMADO_COMPLEMENTO_AUTOR" => (titulo, "&#128172;",
                "O autor incluiu um complemento em um chamado. Consulte os detalhes no aplicativo."),
            "CHAMADO_FINALIZADO" => (titulo, "&#9989;",
                "Um chamado foi finalizado. Consulte os detalhes no aplicativo."),
            "CHAMADO_REABERTURA_SOLICITADA" => (titulo, "&#128259;",
                "Foi solicitada a reabertura de um chamado. Consulte os detalhes no aplicativo."),
            "CHAMADO_REABERTURA_DECISAO" => (titulo, "&#9878;",
                "Há uma decisão sobre reabertura de chamado. Consulte os detalhes no aplicativo."),
            "CHAMADO_CANCELADO" => (titulo, "&#10060;",
                "Um chamado foi cancelado. Consulte os detalhes no aplicativo."),
            _ => ("Atualização de chamado", "&#128276;",
                "Há uma movimentação em um chamado do condomínio. Consulte os detalhes no aplicativo.")
        };
    }

    private static string StripHtmlFrase(string frase) =>
        frase.Replace("<strong>", "", StringComparison.Ordinal)
            .Replace("</strong>", "", StringComparison.Ordinal);
}