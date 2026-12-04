using AppCondominium.Domain.Validators;
using Xunit;

namespace AppCondominium.API.Tests;

public class DocumentoValidatorTests
{
    [Fact]
    public void ValidarCnpjNumerico_AceitaFormatoClassico()
    {
        Assert.True(DocumentoValidator.ValidarCnpj("11222333000181"));
    }

    [Fact]
    public void ValidarCnpjAlfanumerico_AceitaDv00_InRFB2229()
    {
        Assert.True(DocumentoValidator.ValidarCnpj("TQV5UZ31000100"));
        Assert.True(DocumentoValidator.ValidarCnpj("TQ.V5U.Z31/0001-00"));
    }

    [Fact]
    public void ValidarCnpjAlfanumerico_ExemploManualRfb()
    {
        Assert.True(DocumentoValidator.ValidarCnpj("12ABC34501DE35"));
    }

    [Fact]
    public void ValidarCnpjAlfanumerico_RejeitaDvNaoNumerico()
    {
        Assert.False(DocumentoValidator.ValidarCnpj("12ABC34501DEAB"));
    }
}