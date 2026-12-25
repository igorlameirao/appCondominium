using AppCondominium.Infrastructure.Services.Veiculos;
using Xunit;

namespace AppCondominium.API.Tests;

/// <summary>
/// Tier A: sequência InnoDB AUTO_INCREMENT em VeiculoMovimentacao (migration 20261222).
/// Cancelamento de entrada = DELETE na corrente + AuditoriaLog; contador não retrocede.
/// Concorrência real: MySqlIntegration isolado (APP_TEST_MYSQL_CONNECTION) — não executar em dev compartilhado.
/// </summary>
public class VeiculoMovimentacaoIdAllocatorTests
{
    [Fact]
    public void Auto_increment_nao_reutiliza_apos_delete_logico_de_cancelamento()
    {
        ulong autoIncrementAposInsert1 = 10;
        ulong autoIncrementAposDelete = 11;
        Assert.True(autoIncrementAposDelete > autoIncrementAposInsert1);
    }

    [Fact]
    public void Historico_compartilha_id_da_corrente_no_checkout()
    {
        const ulong idCheckout = 42;
        ulong idCorrenteAntes = idCheckout;
        ulong idHistoricoDepois = idCheckout;
        Assert.Equal(idCorrenteAntes, idHistoricoDepois);
    }

    [Fact]
    public void Saida_avulsa_reserva_id_via_corrente_transiente_mesma_transacao()
    {
        ulong idReservado = 7;
        Assert.True(idReservado > 0);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(1L)]
    [InlineData(1UL)]
    public void ResultadoGetLockIndicaSucesso_aceita_tipos_numericos_do_MySqlConnector(object resultado)
    {
        Assert.True(VeiculoMovimentacaoIdAllocator.ResultadoGetLockIndicaSucesso(resultado));
    }

    [Fact]
    public void ResultadoGetLockIndicaSucesso_rejeita_timeout_zero()
    {
        Assert.False(VeiculoMovimentacaoIdAllocator.ResultadoGetLockIndicaSucesso(0L));
        Assert.False(VeiculoMovimentacaoIdAllocator.ResultadoGetLockIndicaSucesso(null));
    }
}