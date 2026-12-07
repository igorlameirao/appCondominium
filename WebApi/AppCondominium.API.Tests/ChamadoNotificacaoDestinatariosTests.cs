using System.Text.Json;
using AppCondominium.Application.Chamados;
using AppCondominium.API.Serialization;
using Xunit;

namespace AppCondominium.API.Tests;

public class ChamadoNotificacaoDestinatariosTests
{
    [Fact]
    public void Dto_SerializaPessoasNoGet()
    {
        var dto = new ChamadoNotificacaoDestinatariosDto
        {
            IdPerfis = [1u, 2u],
            IdPessoas = [10u],
            Pessoas =
            [
                new ChamadoNotificacaoCandidatoDto { IdPessoa = 10, Nome = "Ana" }
            ]
        };
        var opts = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            Converters = { new UtcDateTimeJsonConverter() }
        };
        var json = JsonSerializer.Serialize(dto, opts);
        Assert.Contains("\"pessoas\"", json, StringComparison.Ordinal);
        var back = JsonSerializer.Deserialize<ChamadoNotificacaoDestinatariosDto>(json, opts);
        Assert.NotNull(back);
        Assert.Single(back!.Pessoas);
        Assert.Equal("Ana", back.Pessoas[0].Nome);
    }
}