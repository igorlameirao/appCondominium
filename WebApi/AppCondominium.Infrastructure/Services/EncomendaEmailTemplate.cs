using System.Net;
using AppCondominium.Infrastructure.Services.Email;

namespace AppCondominium.Infrastructure.Services;

internal static class EncomendaEmailTemplate
{
    public static (string Html, string Texto, string Assunto) Recebida(
        string nomeDestinatario,
        string nomeCondominio,
        string codigoEncomenda,
        string unidadeExibicao,
        DateTime dataHoraEntradaUtc,
        string? transportadora,
        string? nomeMoradorDestinatarioEncomenda = null)
    {
        var nomeEsc = WebUtility.HtmlEncode(nomeDestinatario);
        var condoEsc = WebUtility.HtmlEncode(nomeCondominio);
        var codigoEsc = WebUtility.HtmlEncode(codigoEncomenda);
        var unidadeEsc = WebUtility.HtmlEncode(unidadeExibicao);
        var quandoEsc = WebUtility.HtmlEncode(dataHoraEntradaUtc.ToLocalTime().ToString("dd/MM/yyyy HH:mm"));
        var quando = dataHoraEntradaUtc.ToLocalTime().ToString("dd/MM/yyyy HH:mm");

        var corpo = $"""
            <p style="margin:0 0 12px;">Olá, <strong>{nomeEsc}</strong>.</p>
            <p style="margin:0;">Informamos que uma encomenda foi recebida na portaria do condomínio <strong>{condoEsc}</strong> e está disponível para retirada.</p>
            """;

        var linhasInfo = new List<string>
        {
            $"Código: <strong>{codigoEsc}</strong>",
            $"Unidade: <strong>{unidadeEsc}</strong>",
            $"Recebida em: <strong>{quandoEsc}</strong>"
        };
        if (!string.IsNullOrWhiteSpace(nomeMoradorDestinatarioEncomenda))
            linhasInfo.Add(
                $"Morador destinatário: <strong>{WebUtility.HtmlEncode(nomeMoradorDestinatarioEncomenda.Trim())}</strong>");
        if (!string.IsNullOrWhiteSpace(transportadora))
            linhasInfo.Add($"Transportadora: <strong>{WebUtility.HtmlEncode(transportadora.Trim())}</strong>");

        var blocoInfo = string.Join("<br/>", linhasInfo);

        var html = TransactionalEmailLayout.MontarHtml(new TransactionalEmailLayout.Conteudo
        {
            Titulo = "Encomenda recebida",
            CorpoHtml = corpo,
            BlocoInformativoHtml = blocoInfo,
            IconeDestaque = "&#128230;",
            LogoUrl = TransactionalEmailLayout.LogoPadraoHttps
        });

        var textoTransportadora = string.IsNullOrWhiteSpace(transportadora)
            ? string.Empty
            : $"\nTransportadora: {transportadora.Trim()}";
        var textoMorador = string.IsNullOrWhiteSpace(nomeMoradorDestinatarioEncomenda)
            ? string.Empty
            : $"\nMorador destinatário: {nomeMoradorDestinatarioEncomenda.Trim()}";

        var texto = $"""
            Olá, {nomeDestinatario}.

            Encomenda recebida — AppCondominium

            Uma encomenda foi recebida na portaria do condomínio {nomeCondominio} e está disponível para retirada.

            Código: {codigoEncomenda}
            Unidade: {unidadeExibicao}
            Recebida em: {quando}{textoMorador}{textoTransportadora}

            AppCondominium — mensagem automática.
            """;

        var assunto = $"Encomenda recebida — {codigoEncomenda} — AppCondominium";
        return (html, texto, assunto);
    }

    public static (string Html, string Texto, string Assunto) Retirada(
        string nomeDestinatario,
        string nomeCondominio,
        string codigoEncomenda,
        string unidadeExibicao,
        DateTime dataHoraRetiradaUtc,
        string? nomeMoradorDestinatarioEncomenda = null)
    {
        var nomeEsc = WebUtility.HtmlEncode(nomeDestinatario);
        var condoEsc = WebUtility.HtmlEncode(nomeCondominio);
        var codigoEsc = WebUtility.HtmlEncode(codigoEncomenda);
        var unidadeEsc = WebUtility.HtmlEncode(unidadeExibicao);
        var quandoEsc = WebUtility.HtmlEncode(dataHoraRetiradaUtc.ToLocalTime().ToString("dd/MM/yyyy HH:mm"));
        var quando = dataHoraRetiradaUtc.ToLocalTime().ToString("dd/MM/yyyy HH:mm");

        var corpo = $"""
            <p style="margin:0 0 12px;">Olá, <strong>{nomeEsc}</strong>.</p>
            <p style="margin:0;">Registramos a retirada da sua encomenda no condomínio <strong>{condoEsc}</strong>.</p>
            """;

        var linhaMorador = string.IsNullOrWhiteSpace(nomeMoradorDestinatarioEncomenda)
            ? string.Empty
            : $"<br/>Morador destinatário: <strong>{WebUtility.HtmlEncode(nomeMoradorDestinatarioEncomenda.Trim())}</strong>";
        var blocoInfo = $"""
            Código: <strong>{codigoEsc}</strong><br/>
            Unidade: <strong>{unidadeEsc}</strong><br/>
            Retirada em: <strong>{quandoEsc}</strong>{linhaMorador}
            """;

        var html = TransactionalEmailLayout.MontarHtml(new TransactionalEmailLayout.Conteudo
        {
            Titulo = "Encomenda retirada",
            CorpoHtml = corpo,
            BlocoInformativoHtml = blocoInfo,
            IconeDestaque = "&#9989;",
            LogoUrl = TransactionalEmailLayout.LogoPadraoHttps
        });

        var textoMorador = string.IsNullOrWhiteSpace(nomeMoradorDestinatarioEncomenda)
            ? string.Empty
            : $"\nMorador destinatário: {nomeMoradorDestinatarioEncomenda.Trim()}";

        var texto = $"""
            Olá, {nomeDestinatario}.

            Encomenda retirada — AppCondominium

            Registramos a retirada da encomenda no condomínio {nomeCondominio}.

            Código: {codigoEncomenda}
            Unidade: {unidadeExibicao}
            Retirada em: {quando}{textoMorador}

            AppCondominium — mensagem automática.
            """;

        var assunto = $"Encomenda retirada — {codigoEncomenda} — AppCondominium";
        return (html, texto, assunto);
    }
}