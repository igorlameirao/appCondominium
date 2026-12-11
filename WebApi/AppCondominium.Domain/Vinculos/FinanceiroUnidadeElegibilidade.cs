using AppCondominium.Domain.Entities;

namespace AppCondominium.Domain.Vinculos;

/// <summary>
/// Elegibilidade ao card Financeiro da unidade (morador): Proprietário na unidade
/// ou Representante legal de pessoa jurídica proprietária na mesma unidade.
/// </summary>
public static class FinanceiroUnidadeElegibilidade
{
    public static bool PodeVerFinanceiroUnidade(
        uint idUnidade,
        IReadOnlyList<PessoaVinculo> vinculosPessoaAtivosNoCondominio,
        IReadOnlyList<PessoaVinculo> vinculosProprietarioPjRelacionadosAtivos)
    {
        if (TemProprietarioDireto(idUnidade, vinculosPessoaAtivosNoCondominio))
            return true;

        return vinculosProprietarioPjRelacionadosAtivos.Any(v =>
            v.IdUnidade == idUnidade
            && v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario);
    }

    public static bool TemProprietarioDireto(
        uint idUnidade,
        IEnumerable<PessoaVinculo> vinculosPessoa)
    {
        return vinculosPessoa.Any(v =>
            v.IdUnidade == idUnidade
            && v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario);
    }

    public static IReadOnlyList<uint> IdsPessoaJuridicaRepresentadas(
        IEnumerable<PessoaVinculo> vinculosPessoa)
    {
        return vinculosPessoa
            .Where(v =>
                v.CodigoPapelVinculo == PapelVinculoCodigos.RepresentanteLegal
                && v.IdPessoaRelacionada is uint id
                && id > 0)
            .Select(v => v.IdPessoaRelacionada!.Value)
            .Distinct()
            .ToList();
    }

    public static bool EstaAtivo(PessoaVinculo v, DateOnly hoje) =>
        PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje);
}