using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public class VeiculoPlacaUtilTests
{
    [Theory]
    [InlineData("abc1d23", "ABC1D23")]
    [InlineData("ABC-1234", "ABC1234")]
    public void Normaliza_placa_padrao(string entrada, string esperada)
    {
        Assert.Equal(esperada, VeiculoPlacaUtil.Normalizar(entrada));
        Assert.True(VeiculoPlacaUtil.EhPlacaPadrao(esperada));
    }

    [Fact]
    public void Identificacao_temporaria_preserva_espacos_internos()
    {
        var norm = VeiculoPlacaUtil.Normalizar("  BIKE 42  ");
        Assert.Equal("BIKE 42", norm);
        Assert.False(VeiculoPlacaUtil.EhPlacaPadrao(norm));
    }

    [Fact]
    public void MesmaPlaca_ignora_case_em_temporaria()
    {
        Assert.True(VeiculoPlacaUtil.MesmaPlaca("bike 42", "BIKE 42"));
    }
}