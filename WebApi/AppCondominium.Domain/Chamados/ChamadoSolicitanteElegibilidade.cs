using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;

namespace AppCondominium.Domain.Chamados;

/// <summary>Regras de elegibilidade do solicitante na abertura administrativa (combo única).</summary>
public static class ChamadoSolicitanteElegibilidade
{
    public static readonly uint[] PapeisMorador =
    [
        PapelVinculoCodigos.Proprietario,
        PapelVinculoCodigos.Morador,
        PapelVinculoCodigos.Locatario,
        PapelVinculoCodigos.DependenteUnidade
    ];

    /// <summary>Vínculos de gestão/colaboração do condomínio que podem representar a administração como solicitante.</summary>
    public static readonly uint[] PapeisAdministracao =
    [
        PapelVinculoCodigos.Sindico,
        PapelVinculoCodigos.Subsindico,
        PapelVinculoCodigos.Conselheiro,
        PapelVinculoCodigos.Administradora,
        PapelVinculoCodigos.Funcionario,
        PapelVinculoCodigos.Terceirizado,
        PapelVinculoCodigos.PrestadorCondominio
    ];

    public static bool Vigente(PessoaVinculo v, DateOnly hoje) =>
        v.DataInicio <= hoje && (v.DataFim == null || v.DataFim >= hoje);

    public static bool EhMoradorElegivel(PessoaVinculo v) =>
        v.IdUnidade != null
        && v.CodigoPapelVinculo != null
        && PapeisMorador.Contains(v.CodigoPapelVinculo.Value);

    public static bool EhPapelAdministracao(PessoaVinculo v) =>
        v.CodigoPapelVinculo != null && PapeisAdministracao.Contains(v.CodigoPapelVinculo.Value);

    public static bool PapelExplicitamenteInelegivel(uint codigoPapel) =>
        codigoPapel is PapelVinculoCodigos.Fornecedor
            or PapelVinculoCodigos.PrestadorUnidade
            or PapelVinculoCodigos.RepresentanteLegal
            or PapelVinculoCodigos.Visitante
            or PapelVinculoCodigos.Entregador
            or PapelVinculoCodigos.Corretor
            or PapelVinculoCodigos.Hospede
            or PapelVinculoCodigos.FamiliarUnidade
            or PapelVinculoCodigos.FamiliarPessoa
            or PapelVinculoCodigos.DependentePessoa;

    public static bool PodeSerSolicitanteMorador(PessoaVinculo v) => EhMoradorElegivel(v);

    public static bool PodeSerSolicitanteAdministracao(PessoaVinculo v) =>
        EhPapelAdministracao(v)
        && v.CodigoPapelVinculo is uint papel
        && !PapelExplicitamenteInelegivel(papel);
}