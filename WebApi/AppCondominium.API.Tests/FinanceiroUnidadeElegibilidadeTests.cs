using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using Xunit;

namespace AppCondominium.API.Tests;

public class FinanceiroUnidadeElegibilidadeTests
{
    private static readonly DateOnly Inicio = new(2024, 1, 1);

    [Fact]
    public void Proprietario_direto_na_unidade_permite_financeiro()
    {
        const uint unidade = 10;
        var vinculos = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = 1,
                IdCondominio = 1,
                IdUnidade = unidade,
                CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        Assert.True(FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidade, vinculos, Array.Empty<PessoaVinculo>()));
    }

    [Fact]
    public void Morador_na_unidade_nao_permite_financeiro()
    {
        const uint unidade = 10;
        var vinculos = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = 1,
                IdCondominio = 1,
                IdUnidade = unidade,
                CodigoPapelVinculo = PapelVinculoCodigos.Morador,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        Assert.False(FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidade, vinculos, Array.Empty<PessoaVinculo>()));
    }

    [Fact]
    public void Representante_legal_de_PJ_proprietaria_permite_financeiro()
    {
        const uint unidade = 55;
        const uint pf = 2;
        const uint pj = 99;
        var vinculosPf = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = pf,
                IdCondominio = 1,
                CodigoPapelVinculo = PapelVinculoCodigos.RepresentanteLegal,
                IdPessoaRelacionada = pj,
                DataInicio = Inicio,
                Responsavel = 0,
            },
            new()
            {
                IdPessoa = pf,
                IdCondominio = 1,
                IdUnidade = unidade,
                CodigoPapelVinculo = PapelVinculoCodigos.Morador,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        var proprietarioPj = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = pj,
                IdCondominio = 1,
                IdUnidade = unidade,
                CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        Assert.True(FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidade, vinculosPf, proprietarioPj));
    }

    [Fact]
    public void Representante_legal_sem_PJ_proprietaria_na_unidade_nao_permite()
    {
        const uint unidade = 55;
        const uint pf = 2;
        const uint pj = 99;
        var vinculosPf = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = pf,
                IdCondominio = 1,
                CodigoPapelVinculo = PapelVinculoCodigos.RepresentanteLegal,
                IdPessoaRelacionada = pj,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        var proprietarioPjOutraUnidade = new List<PessoaVinculo>
        {
            new()
            {
                IdPessoa = pj,
                IdCondominio = 1,
                IdUnidade = 77,
                CodigoPapelVinculo = PapelVinculoCodigos.Proprietario,
                DataInicio = Inicio,
                Responsavel = 0,
            },
        };

        Assert.False(FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
            unidade, vinculosPf, proprietarioPjOutraUnidade));
    }
}