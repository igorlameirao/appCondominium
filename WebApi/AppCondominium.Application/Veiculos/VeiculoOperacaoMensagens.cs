namespace AppCondominium.Application.Veiculos;

/// <summary>Mensagens operacionais do módulo veicular (sem detalhes técnicos).</summary>
public static class VeiculoOperacaoMensagens
{
    public const string SaidaNaoRegistrada =
        "Não foi possível registrar a saída. Verifique os dados informados e tente novamente.";

    public const string SaidaAvulsaBloqueioIdentificador =
        "Não foi possível gerar o registro da movimentação. Solicite ao administrador a atualização do banco de dados do condomínio.";

    public const string PermissaoInsuficiente = "Permissão insuficiente para esta operação.";

    public static string MapearInvalidOperation(InvalidOperationException ex)
    {
        var msg = ex.Message;
        if (msg.Contains("AUTO_INCREMENT", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("IdVeiculoMovimentacao não foi gerado", StringComparison.Ordinal))
            return SaidaAvulsaBloqueioIdentificador;
        if (msg.Contains("bloqueio para gerar identificador", StringComparison.Ordinal))
            return "Outra operação veicular está em andamento. Aguarde alguns instantes e tente novamente.";
        if (msg.Contains("entrada aberta", StringComparison.OrdinalIgnoreCase))
            return msg;
        if (msg.Contains("Confirme a saída avulsa", StringComparison.Ordinal))
            return msg;
        return SaidaNaoRegistrada;
    }
}