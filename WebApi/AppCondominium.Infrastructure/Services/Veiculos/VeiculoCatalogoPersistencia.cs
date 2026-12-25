using AppCondominium.Application.Exceptions;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public static class VeiculoCatalogoPersistencia
{
    public static async Task SalvarAsync(Func<Task> salvar, string mensagemDuplicidade, CancellationToken ct)
    {
        try
        {
            await salvar();
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            throw new RegistroConflitanteException(mensagemDuplicidade, ex);
        }
    }
}