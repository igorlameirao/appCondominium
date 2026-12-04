using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;

namespace AppCondominium.Application.Encomendas;

/// <summary>Conjunto lógico de autorizações pontuais criadas no mesmo lote atômico.</summary>
public static class EncomendaAutorizacaoGrupoUtil
{
    public static bool EhPontual(EncomendaAutorizacaoRetirada a) =>
        a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual;

    public static string ChaveGrupoPontual(EncomendaAutorizacaoRetirada a) =>
        $"{a.IdVinculoConcedente}|{a.IdPessoaCriador}|{a.DataCriacao?.Ticks}|{NormalizarNome(a.NomeTerceiro)}";

    public static bool MesmoGrupoPontual(EncomendaAutorizacaoRetirada a, EncomendaAutorizacaoRetirada b) =>
        EhPontual(a) && EhPontual(b) && ChaveGrupoPontual(a) == ChaveGrupoPontual(b);

    private static string NormalizarNome(string? nome) =>
        (nome ?? "").Trim().ToUpperInvariant();
}