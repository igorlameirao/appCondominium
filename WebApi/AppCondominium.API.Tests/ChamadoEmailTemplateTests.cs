using System.Net;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Services.Chamado;
using AppCondominium.Infrastructure.Services.Email;
using Xunit;

namespace AppCondominium.API.Tests;

public class ChamadoEmailTemplateTests
{
    public static TheoryData<string> TodosEventosEmailChamado => new(
        NotificacaoTipoCatalogo.Todos
            .Where(t => t.EmailDisponivel
                && t.Codigo.StartsWith("CHAMADO_", StringComparison.Ordinal)
                && t.Codigo != NotificacaoTipoCatalogo.PreferenciaChamadoUnificada)
            .Select(t => t.Codigo));

    [Theory]
    [MemberData(nameof(TodosEventosEmailChamado))]
    public void Movimentacao_usa_layout_transacional_sem_expor_conteudo_do_chamado(string codigoTipo)
    {
        const string assuntoChamado = "Interfone quebrado na portaria";
        const string descricaoChamado = "O interfone não toca há três dias";
        var protocolo = "CHAM-00042";

        var descricaoEvento = NotificacaoTipoCatalogo.Exigir(codigoTipo).Descricao;
        var (html, texto, assunto) = ChamadoEmailTemplate.Movimentacao(
            "Maria", "Residencial Aurora", protocolo, codigoTipo);

        Assert.True(html.Contains("<!DOCTYPE html>", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(TransactionalEmailLayout.LogoPadraoHttps, html);
        Assert.Contains(TransactionalEmailLayout.NomeProduto, html);
        Assert.Contains(protocolo, html);
        Assert.Contains(WebUtility.HtmlEncode("Residencial Aurora"), html);
        Assert.Contains(WebUtility.HtmlEncode(descricaoEvento), html);
        Assert.DoesNotContain(assuntoChamado, html);
        Assert.DoesNotContain(descricaoChamado, html);

        Assert.Contains(protocolo, texto);
        Assert.Contains("Maria", texto);
        Assert.Contains(descricaoEvento, texto);
        Assert.DoesNotContain(assuntoChamado, texto);
        Assert.DoesNotContain(descricaoChamado, texto);

        Assert.Contains(protocolo, assunto);
        Assert.Contains("AppCondominium", assunto);
        Assert.Contains(descricaoEvento, assunto);
    }

    [Fact]
    public void Todos_eventos_CHAMADO_com_email_disponivel_tem_icone_distinto()
    {
        var icones = NotificacaoTipoCatalogo.Todos
            .Where(t => t.EmailDisponivel
                && t.Codigo.StartsWith("CHAMADO_", StringComparison.Ordinal)
                && t.Codigo != NotificacaoTipoCatalogo.PreferenciaChamadoUnificada)
            .Select(t => ChamadoEmailTemplate.ResolverApresentacao(t.Codigo, t.Descricao).Icone)
            .Distinct()
            .ToList();
        Assert.True(icones.Count >= 5);
    }
}