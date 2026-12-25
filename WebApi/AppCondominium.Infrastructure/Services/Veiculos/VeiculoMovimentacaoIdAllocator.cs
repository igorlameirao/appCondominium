using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace AppCondominium.Infrastructure.Services.Veiculos;

/// <summary>
/// Sequência <c>IdVeiculoMovimentacao</c> via AUTO_INCREMENT em <see cref="VeiculoMovimentacao"/> (InnoDB não reutiliza após DELETE).
/// Histórico recebe o mesmo ID no checkout ou na saída avulsa (reserva transiente na corrente, mesma transação).
/// GET_LOCK opcional (sessão MySQL); saída avulsa usa apenas AUTO_INCREMENT na mesma transação.
/// </summary>
internal static class VeiculoMovimentacaoIdAllocator
{
    private const int LockTimeoutSeconds = 15;

    public static async Task<IAsyncDisposable> AdquirirLockAsync(AppDbContext db, uint idCondominio, CancellationToken ct)
    {
        if (!db.Database.IsRelational())
            return new VeiculoMovimentacaoIdLockNop();

        var lockName = $"appcond_veic_mov_{idCondominio}";
        await GarantirConexaoAbertaAsync(db, ct);

        await using var cmdLock = db.Database.GetDbConnection().CreateCommand();
        VincularTransacaoAtiva(db, cmdLock);
        cmdLock.CommandText = "SELECT GET_LOCK(@name, @timeout)";
        var pName = cmdLock.CreateParameter();
        pName.ParameterName = "@name";
        pName.Value = lockName;
        cmdLock.Parameters.Add(pName);
        var pTimeout = cmdLock.CreateParameter();
        pTimeout.ParameterName = "@timeout";
        pTimeout.Value = LockTimeoutSeconds;
        cmdLock.Parameters.Add(pTimeout);

        var lockResult = await cmdLock.ExecuteScalarAsync(ct);
        if (!ResultadoGetLockIndicaSucesso(lockResult))
            throw new InvalidOperationException("Não foi possível obter bloqueio para gerar identificador da movimentação.");

        return new VeiculoMovimentacaoIdLock(db, lockName);
    }

    /// <summary>
    /// Saída avulsa (só histórico): consome AUTO_INCREMENT com insert+delete na corrente na mesma unidade de persistência.
    /// Em MySQL relacional usa SQL direto para não gerar auditoria/change-tracker na linha transiente.
    /// </summary>
    public static async Task<ulong> ReservarIdViaCorrenteTransienteAsync(
        AppDbContext db, VeiculoMovimentacao esqueleto, CancellationToken ct)
    {
        if (!db.Database.IsRelational())
            return await ReservarIdViaEfInMemoryAsync(db, esqueleto, ct);

        if (!db.Database.IsMySql())
            return await ReservarIdViaEfRelacionalAsync(db, esqueleto, ct);

        await GarantirConexaoAbertaAsync(db, ct);
        var conn = db.Database.GetDbConnection();

        await using (var insert = conn.CreateCommand())
        {
            VincularTransacaoAtiva(db, insert);
            insert.CommandText = """
                INSERT INTO VeiculoMovimentacao
                  (IdCondominio, IdVeiculo, IdUnidade, DataHoraEntrada, IdPessoaEntrada, FinalidadeEntrada)
                VALUES
                  (@condo, @veiculo, @uni, @entrada, NULL, @fin);
                """;
            Adicionar(insert, "@condo", esqueleto.IdCondominio);
            Adicionar(insert, "@veiculo", esqueleto.IdVeiculo);
            Adicionar(insert, "@uni", (object?)esqueleto.IdUnidade ?? DBNull.Value);
            Adicionar(insert, "@entrada", esqueleto.DataHoraEntrada);
            Adicionar(insert, "@fin", esqueleto.FinalidadeEntrada);
            await insert.ExecuteNonQueryAsync(ct);
        }

        ulong id;
        await using (var sel = conn.CreateCommand())
        {
            VincularTransacaoAtiva(db, sel);
            sel.CommandText = "SELECT LAST_INSERT_ID();";
            var scalar = await sel.ExecuteScalarAsync(ct);
            id = Convert.ToUInt64(scalar);
        }

        if (id == 0)
            throw new InvalidOperationException(
                "VeiculoMovimentacao.IdVeiculoMovimentacao não foi gerado. Aplique a migration AUTO_INCREMENT (20261222_veiculos_mov_id_autoincrement.sql).");

        await using (var del = conn.CreateCommand())
        {
            VincularTransacaoAtiva(db, del);
            del.CommandText = "DELETE FROM VeiculoMovimentacao WHERE IdVeiculoMovimentacao = @id AND IdCondominio = @condo;";
            Adicionar(del, "@id", id);
            Adicionar(del, "@condo", esqueleto.IdCondominio);
            await del.ExecuteNonQueryAsync(ct);
        }

        return id;
    }

    private static async Task<ulong> ReservarIdViaEfRelacionalAsync(
        AppDbContext db, VeiculoMovimentacao esqueleto, CancellationToken ct)
    {
        db.VeiculoMovimentacao.Add(esqueleto);
        await db.SaveChangesAsync(ct);
        var id = esqueleto.IdVeiculoMovimentacao;
        if (id == 0)
            throw new InvalidOperationException(
                "VeiculoMovimentacao.IdVeiculoMovimentacao não foi gerado. Aplique a migration AUTO_INCREMENT (20261222_veiculos_mov_id_autoincrement.sql).");
        db.VeiculoMovimentacao.Remove(esqueleto);
        return id;
    }

    private static async Task<ulong> ReservarIdViaEfInMemoryAsync(
        AppDbContext db, VeiculoMovimentacao esqueleto, CancellationToken ct)
    {
        db.VeiculoMovimentacao.Add(esqueleto);
        await db.SaveChangesAsync(ct);
        var id = esqueleto.IdVeiculoMovimentacao;
        if (id == 0)
        {
            var maxCorrente = await db.VeiculoMovimentacao.MaxAsync(m => (ulong?)m.IdVeiculoMovimentacao, ct) ?? 0;
            var maxHist = await db.VeiculoMovimentacaoHistorico.MaxAsync(m => (ulong?)m.IdVeiculoMovimentacao, ct) ?? 0;
            id = Math.Max(maxCorrente, maxHist) + 1;
            esqueleto.IdVeiculoMovimentacao = id;
        }

        db.VeiculoMovimentacao.Remove(esqueleto);
        return id;
    }

    private static void VincularTransacaoAtiva(AppDbContext db, System.Data.Common.DbCommand cmd)
    {
        if (db.Database.CurrentTransaction is IDbContextTransaction tx)
            cmd.Transaction = tx.GetDbTransaction();
    }

    private static void Adicionar(System.Data.Common.DbCommand cmd, string nome, object valor)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = nome;
        p.Value = valor;
        cmd.Parameters.Add(p);
    }

    /// <summary>MySqlConnector devolve <see cref="long"/>; comparar só com <c>int</c> falha e simula contenção permanente.</summary>
    internal static bool ResultadoGetLockIndicaSucesso(object? lockResult) =>
        lockResult switch
        {
            null => false,
            int i => i == 1,
            long l => l == 1,
            uint u => u == 1,
            ulong ul => ul == 1,
            decimal d => d == 1,
            byte b => b == 1,
            sbyte sb => sb == 1,
            short s => s == 1,
            _ => Convert.ToInt64(lockResult) == 1
        };

    private static async Task GarantirConexaoAbertaAsync(AppDbContext db, CancellationToken ct)
    {
        if (db.Database.GetDbConnection().State != System.Data.ConnectionState.Open)
            await db.Database.OpenConnectionAsync(ct);
    }

    internal sealed class VeiculoMovimentacaoIdLockNop : IAsyncDisposable
    {
        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }

    internal sealed class VeiculoMovimentacaoIdLock(AppDbContext db, string lockName) : IAsyncDisposable
    {
        private bool _liberado;

        public async ValueTask DisposeAsync()
        {
            if (_liberado)
                return;
            _liberado = true;
            try
            {
                if (db.Database.GetDbConnection().State != System.Data.ConnectionState.Open)
                    await db.Database.OpenConnectionAsync();
                await using var cmdRelease = db.Database.GetDbConnection().CreateCommand();
                VincularTransacaoAtiva(db, cmdRelease);
                cmdRelease.CommandText = "SELECT RELEASE_LOCK(@name)";
                var pr = cmdRelease.CreateParameter();
                pr.ParameterName = "@name";
                pr.Value = lockName;
                cmdRelease.Parameters.Add(pr);
                await cmdRelease.ExecuteScalarAsync();
            }
            catch
            {
                // Lock expira com a sessão; não mascarar exceção do fluxo principal.
            }
        }
    }
}