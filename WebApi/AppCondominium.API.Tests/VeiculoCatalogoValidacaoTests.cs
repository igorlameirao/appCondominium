using AppCondominium.Application.Validation;
using Xunit;

namespace AppCondominium.API.Tests;

public class VeiculoCatalogoValidacaoTests
{
    [Theory]
    [InlineData("Civic")]
    [InlineData("GM - Chevrolet")]
    public void Nome_valido_nao_dispara(string nome)
    {
        var n = VeiculoCatalogoValidacao.NormalizarNome(nome);
        VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Modelo", n);
        Assert.False(VeiculoCatalogoValidacao.PareceConterVersaoAnoOuMotorizacao(n));
    }

    [Theory]
    [InlineData("Civic 1.0")]
    [InlineData("Uno 2020")]
    [InlineData("Golf 1.6 TSI")]
    public void Nome_com_versao_ou_ano_rejeita(string nome)
    {
        var n = VeiculoCatalogoValidacao.NormalizarNome(nome);
        Assert.True(VeiculoCatalogoValidacao.PareceConterVersaoAnoOuMotorizacao(n));
        Assert.Throws<ArgumentException>(() =>
            VeiculoCatalogoValidacao.GarantirNomeSemVersaoOuMotorizacao("Modelo", n));
    }

    [Fact]
    public void NormalizarNome_remove_espacos_extras()
    {
        Assert.Equal("Alfa Romeo", VeiculoCatalogoValidacao.NormalizarNome("  Alfa   Romeo  "));
    }
}