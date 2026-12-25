using AppCondominium.Application.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

public sealed class VeiculoFiltroHistoricoDataTests
{
    [Fact]
    public void Normalizar_limite_superior_e_inicio_do_dia_seguinte()
    {
        var dia = new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified);
        var (_, ate) = VeiculoFiltroHistoricoData.Normalizar(null, dia);

        Assert.NotNull(ate);
        Assert.Equal(new DateTime(2026, 12, 23, 0, 0, 0), ate);
    }

    [Fact]
    public void Normalizar_data_inicial_comeca_no_inicio_do_dia()
    {
        var dia = new DateTime(2026, 12, 22, 15, 30, 0, DateTimeKind.Unspecified);
        var (de, _) = VeiculoFiltroHistoricoData.Normalizar(dia, null);

        Assert.NotNull(de);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0), de);
    }

    [Fact]
    public void TryValidar_rejeita_periodo_invertido_sem_corrigir()
    {
        var (ok, erro, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-23", "2026-12-22");

        Assert.False(ok);
        Assert.Equal(VeiculoFiltroHistoricoData.MensagemPeriodoInvertido, erro);
        Assert.Null(de);
        Assert.Null(ate);
    }

    [Fact]
    public void TryValidar_interpreta_yyyy_MM_dd_sem_fuso()
    {
        var (ok, erro, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");

        Assert.True(ok);
        Assert.Null(erro);
        Assert.NotNull(de);
        Assert.NotNull(ate);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified), de.Value);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified), ate.Value);
    }

    [Fact]
    public void TryValidar_rejeita_data_invalida()
    {
        var (ok, erro, _, _) = VeiculoFiltroHistoricoData.TryValidarParametrosQuery("não-é-data", null);

        Assert.False(ok);
        Assert.Equal(VeiculoFiltroHistoricoData.MensagemDataInvalida, erro);
    }

    [Fact]
    public void ParseDiaCivilQuery_ignora_componente_de_hora_em_iso()
    {
        var dia = VeiculoFiltroHistoricoData.ParseDiaCivilQuery("2026-12-22T15:00:00.000Z");

        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified), dia);
    }

    [Fact]
    public void TryValidar_entrada_reutiliza_dia_civil()
    {
        var (ok, erro, de, ate) = VeiculoFiltroHistoricoData.TryValidarParametrosEntradaQuery("2026-12-22", "2026-12-22");

        Assert.True(ok);
        Assert.Null(erro);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified), de);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Unspecified), ate);
    }

    [Fact]
    public void Filtro_dia_22_exclui_saida_no_dia_23_mesmo_instante_proximo()
    {
        var (ok, _, de, ateInclusivo) =
            VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");
        Assert.True(ok);
        var (_, ateExclusivo) = VeiculoFiltroHistoricoData.Normalizar(de, ateInclusivo);
        var saida23 = new DateTime(2026, 12, 23, 0, 5, 0, DateTimeKind.Unspecified);

        Assert.True(saida23 >= ateExclusivo);
        Assert.True(saida23 >= de);
    }

    [Fact]
    public void Filtro_dia_22_inclui_ultimo_instante_do_dia_22()
    {
        var (ok, _, de, ateInclusivo) =
            VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");
        Assert.True(ok);
        var (_, ateExclusivo) = VeiculoFiltroHistoricoData.Normalizar(de, ateInclusivo);
        var fimDia22 = new DateTime(2026, 12, 22, 23, 59, 59, DateTimeKind.Unspecified);

        Assert.True(fimDia22 >= de);
        Assert.True(fimDia22 < ateExclusivo);
    }

    [Fact]
    public void Filtro_dia_22_exclui_meia_noite_do_dia_23()
    {
        var (ok, _, de, ateInclusivo) =
            VeiculoFiltroHistoricoData.TryValidarParametrosQuery("2026-12-22", "2026-12-22");
        Assert.True(ok);
        var (_, ateExclusivo) = VeiculoFiltroHistoricoData.Normalizar(de, ateInclusivo);
        var meiaNoite23 = new DateTime(2026, 12, 23, 0, 0, 0, DateTimeKind.Unspecified);

        Assert.False(meiaNoite23 < ateExclusivo!.Value && meiaNoite23 >= de!.Value);
    }
}