using System.Text.Json;
using AppCondominium.Infrastructure.Auditing;
using Xunit;

namespace AppCondominium.API.Tests;

public class AuditoriaValorFormatadorTests
{
    [Theory]
    [InlineData("true", "Sim")]
    [InlineData("false", "Não")]
    [InlineData("TRUE", "Sim")]
    [InlineData("0", "Não")]
    [InlineData("1", "Sim")]
    public void String_historica_booleana_vai_para_sim_nao(string entrada, string esperado)
    {
        using var doc = JsonDocument.Parse($"\"{entrada}\"");
        Assert.Equal(esperado, AuditoriaValorFormatador.FormatarComCampo("Ativo", doc.RootElement, null));
    }

    [Fact]
    public void Json_booleano_nativo_vai_para_sim_nao()
    {
        using var doc = JsonDocument.Parse("{\"Ativo\":true}");
        var ativo = doc.RootElement.GetProperty("Ativo");
        Assert.Equal("Sim", AuditoriaValorFormatador.FormatarEscalar(ativo));
        Assert.Equal("Não", AuditoriaValorFormatador.FormatarEscalar(
            JsonDocument.Parse("false").RootElement));
    }

    [Fact]
    public void Data_iso_formatada_em_pt_br()
    {
        using var doc = JsonDocument.Parse("\"2024-03-15T14:30:00Z\"");
        var texto = AuditoriaValorFormatador.FormatarComCampo("DataHora", doc.RootElement, null);
        Assert.Matches(@"\d{2}/\d{2}/\d{4} \d{2}:\d{2}:\d{2}", texto);
    }

    [Fact]
    public void TipoOperacao_enum_amigavel()
    {
        using var doc = JsonDocument.Parse("2");
        Assert.Equal("Alteração", AuditoriaValorFormatador.FormatarComCampo("TipoOperacao", doc.RootElement, null));
    }

    [Theory]
    [InlineData(1, "Ativo")]
    [InlineData(2, "Inativo")]
    [InlineData(3, "Interditada")]
    public void Vaga_Status_enum_amigavel_por_entidade(int status, string esperado)
    {
        using var doc = JsonDocument.Parse(status.ToString());
        Assert.Equal(esperado, AuditoriaValorFormatador.FormatarComCampo("Status", doc.RootElement, null, "Vaga"));
    }

    [Fact]
    public void Vaga_Status_string_historica()
    {
        using var doc = JsonDocument.Parse("\"2\"");
        Assert.Equal("Inativo", AuditoriaValorFormatador.FormatarComCampo("Status", doc.RootElement, null, "Vaga"));
        using var docAtivo = JsonDocument.Parse("\"1\"");
        Assert.Equal("Ativo", AuditoriaValorFormatador.FormatarComCampo("Status", docAtivo.RootElement, null, "Vaga"));
    }

    [Fact]
    public void Status_outra_entidade_nao_aplica_vaga_status()
    {
        using var doc = JsonDocument.Parse("1");
        Assert.Equal("1", AuditoriaValorFormatador.FormatarComCampo("Status", doc.RootElement, null, "Veiculo"));
    }

    [Theory]
    [InlineData("finalidadeEntrada", 1, "Morador")]
    [InlineData("finalidadeEntrada", 3, "Visitante")]
    [InlineData("modoControleLimiteVagas", 2, "Bloquear")]
    public void Campos_veiculo_enum_amigavel(string campo, int valor, string esperado)
    {
        using var doc = JsonDocument.Parse(valor.ToString());
        Assert.Equal(esperado, AuditoriaValorFormatador.FormatarComCampo(campo, doc.RootElement, null));
    }
}