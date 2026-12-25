using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public class VeiculoExibicaoTests
{
    [Theory]
    [InlineData("Fiat", "Fiat Argo", "Fiat Argo")]
    [InlineData("Volkswagen", "Volkswagen Gol", "Volkswagen Gol")]
    [InlineData("Volkswagen", "Gol", "Volkswagen Gol")]
    [InlineData("Fiat", "Uno", "Fiat Uno")]
    public void FormatarDescricaoModelo_evita_duplicar_fabricante(string fab, string mod, string esperado)
    {
        Assert.Equal(esperado, VeiculoExibicao.FormatarDescricaoModelo(fab, mod));
    }
}