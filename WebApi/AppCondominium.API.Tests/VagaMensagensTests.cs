using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public class VagaMensagensTests
{
    [Fact]
    public void CodigoDuplicado_inclui_codigo_informado()
    {
        var msg = VagaMensagens.CodigoDuplicado("VAGA-001");
        Assert.Equal("Já existe uma vaga cadastrada com o código VAGA-001 neste condomínio.", msg);
    }
}