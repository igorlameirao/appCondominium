using AppCondominium.Application.Common;
using Xunit;

namespace AppCondominium.API.Tests;

public class UnidadeExibicaoTests
{
    [Fact]
    public void FormatarPartes_bloco_e_numero_usa_separador_canonico()
    {
        var texto = UnidadeExibicao.FormatarPartes("Torre A", 101);
        Assert.Equal("Torre A — Unidade 101", texto);
    }

    [Fact]
    public void MapaDescricoesExibicao_desambigua_mesmo_rotulo_base()
    {
        var map = UnidadeExibicao.MapaDescricoesExibicao(new[]
        {
            (2u, "Torre A", (uint?)101),
            (58u, "Torre B", (uint?)101),
        });

        Assert.Equal("Torre A — Unidade 101", map[2]);
        Assert.Equal("Torre B — Unidade 101", map[58]);
    }

    [Fact]
    public void MapaDescricoesExibicao_mesmo_rotulo_base_permanece_canonico()
    {
        var map = UnidadeExibicao.MapaDescricoesExibicao(new[]
        {
            (2u, (string?)null, (uint?)101),
            (58u, (string?)null, (uint?)101),
        });

        Assert.Equal("Unidade 101", map[2]);
        Assert.Equal("Unidade 101", map[58]);
    }

    [Fact]
    public void FormatarDescricaoExibicao_sem_dados_usa_fallback_id()
    {
        Assert.Equal("#99", UnidadeExibicao.FormatarDescricaoExibicao(null, null, 99));
    }
}