using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoMensagensPadraoTests
{
    [Theory]
    [InlineData(1, "1 veículo presente")]
    [InlineData(2, "2 veículos presentes")]
    public void ContagemVeiculosPresentes_pluraliza(int n, string esperado) =>
        Assert.Equal(esperado, VeiculoMensagensPadrao.ContagemVeiculosPresentes(n));

    [Theory]
    [InlineData(1, "1 vaga")]
    [InlineData(3, "3 vagas")]
    public void ContagemVagasLimite_pluraliza(int n, string esperado) =>
        Assert.Equal(esperado, VeiculoMensagensPadrao.ContagemVagasLimite(n));

    [Fact]
    public void AlertaLimiteUnidade_padrao_usa_contagens_pluralizadas_sem_parenteses()
    {
        var texto = VeiculoMensagensPadrao.Interpolar(
            VeiculoMensagensPadrao.AlertaLimiteUnidade,
            new Dictionary<string, string>
            {
                ["{Unidade}"] = "Bloco 1 — Unidade 101",
                ["{ContagemVeiculosPresentes}"] = VeiculoMensagensPadrao.ContagemVeiculosPresentes(1),
                ["{ContagemVagasLimite}"] = VeiculoMensagensPadrao.ContagemVagasLimite(1),
            });

        Assert.Contains("1 vaga", texto);
        Assert.Contains("1 veículo presente", texto);
        Assert.DoesNotContain("(s)", texto);
    }
}