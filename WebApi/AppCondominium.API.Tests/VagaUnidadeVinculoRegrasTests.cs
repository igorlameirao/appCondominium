using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public class VagaUnidadeVinculoRegrasTests
{
    private const string Rotulo = "Bloco A / 101";

    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    public void Vinculo_rejeita_unidade_sem_quantidade(int? quantidade)
    {
        var ex = Assert.Throws<ArgumentException>(() =>
            VagaUnidadeVinculoRegras.GarantirVinculoPermitido(quantidade, 0, Rotulo));
        Assert.Equal(VagaUnidadeVinculoMensagens.UnidadeSemQuantidadeVagas, ex.Message);
    }

    [Fact]
    public void Vinculo_rejeita_quando_contagem_atinge_limite()
    {
        var ex = Assert.Throws<ArgumentException>(() =>
            VagaUnidadeVinculoRegras.GarantirVinculoPermitido(1, 1, Rotulo));
        Assert.Contains("possui 1 vaga vinculada", ex.Message);
        Assert.Contains("limite configurado na unidade é 1", ex.Message);
        Assert.DoesNotContain("(s)", ex.Message);
    }

    [Fact]
    public void Vinculo_permite_quando_abaixo_do_limite()
    {
        VagaUnidadeVinculoRegras.GarantirVinculoPermitido(2, 1, Rotulo);
    }

    [Fact]
    public void Edicao_desconsidera_propria_vaga_na_contagem()
    {
        // 1 vaga já vinculada, limite 1: nova vaga falharia (count=1), mas a vaga em edição é excluída da contagem (count=0).
        VagaUnidadeVinculoRegras.GarantirVinculoPermitido(1, 0, Rotulo);
    }

    [Theory]
    [InlineData(null, 2)]
    [InlineData(0, 1)]
    [InlineData(1, 2)]
    public void Reducao_quantidade_rejeita_abaixo_vinculadas(int? nova, int vinculadas)
    {
        Assert.Throws<ArgumentException>(() =>
            VagaUnidadeVinculoRegras.GarantirQuantidadeNaoAbaixoVinculadas(nova, vinculadas));
    }

    [Fact]
    public void Reducao_quantidade_permite_quando_coerente()
    {
        VagaUnidadeVinculoRegras.GarantirQuantidadeNaoAbaixoVinculadas(2, 2);
        VagaUnidadeVinculoRegras.GarantirQuantidadeNaoAbaixoVinculadas(null, 0);
    }
}