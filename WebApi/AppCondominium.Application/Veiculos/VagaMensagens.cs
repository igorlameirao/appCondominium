namespace AppCondominium.Application.Veiculos;

public static class VagaMensagens
{
    public static string CodigoDuplicado(string codigo) =>
        $"Já existe uma vaga cadastrada com o código {codigo.Trim()} neste condomínio.";
}