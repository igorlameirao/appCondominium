using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using Microsoft.Extensions.Configuration;
using MySqlConnector;

if (!string.Equals(Environment.GetEnvironmentVariable("APP_RDS_READONLY"), "1", StringComparison.Ordinal))
{
    Console.Error.WriteLine("Defina APP_RDS_READONLY=1 para executar consultas somente leitura.");
    return 2;
}

var config = new ConfigurationBuilder()
    .AddEnvironmentVariables()
    .Build();

var cs = config.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(cs))
{
    Console.Error.WriteLine("ConnectionStrings:DefaultConnection ausente.");
    return 1;
}

var emails = new[] { "danilombravo@outlook.com.br", "danilombravo@msn.com.br" };
var hoje = DateOnly.FromDateTime(DateTime.UtcNow);

await using var conn = new MySqlConnection(cs);
await conn.OpenAsync();
Console.WriteLine($"RDS readonly | hoje(UTC)={hoje:yyyy-MM-dd}");
Console.WriteLine();

foreach (var email in emails)
{
    Console.WriteLine($"========== {email} ==========");
    await DumpPessoaAsync(conn, email, hoje);
    Console.WriteLine();
}

return 0;

static async Task DumpPessoaAsync(MySqlConnection conn, string email, DateOnly hoje)
{
    const string pessoaSql = """
        SELECT pf.IdPessoa, pf.Nome, pf.email
        FROM pessoafisica pf
        WHERE LOWER(TRIM(pf.email)) = LOWER(TRIM(@email))
        LIMIT 5
        """;

    await using var cmdP = new MySqlCommand(pessoaSql, conn);
    cmdP.Parameters.AddWithValue("@email", email);
    await using var rP = await cmdP.ExecuteReaderAsync();
    var pessoas = new List<(uint IdPessoa, string Nome)>();
    while (await rP.ReadAsync())
    {
        var id = Convert.ToUInt32(rP.GetValue(0));
        var nome = rP.GetValue(1)?.ToString() ?? "";
        pessoas.Add((id, nome));
        Console.WriteLine($"IdPessoa={id} Nome={nome}");
    }

    await rP.CloseAsync();
    if (pessoas.Count == 0)
    {
        Console.WriteLine("(sem pessoafisica para o e-mail)");
        return;
    }

    foreach (var (idPessoa, _) in pessoas)
    {
        const string vincSql = """
            SELECT pv.IdVinculo, pv.IdCondominio, pv.IdUnidade, pv.CodigoPapelVinculo,
                   pv.IdPessoaRelacionada, pv.DataInicio, pv.DataFim, pv.Responsavel
            FROM PessoaVinculo pv
            WHERE pv.IdPessoa = @id
            ORDER BY pv.IdCondominio, pv.IdUnidade, pv.CodigoPapelVinculo
            """;

        await using var cmdV = new MySqlCommand(vincSql, conn);
        cmdV.Parameters.AddWithValue("@id", idPessoa);
        await using var rV = await cmdV.ExecuteReaderAsync();

        var vinculos = new List<PessoaVinculo>();
        Console.WriteLine($"-- vínculos IdPessoa={idPessoa} --");
        while (await rV.ReadAsync())
        {
            var v = new PessoaVinculo
            {
                IdVinculo = Convert.ToUInt32(rV.GetValue(0)),
                IdCondominio = rV.IsDBNull(1) ? null : Convert.ToUInt32(rV.GetValue(1)),
                IdUnidade = rV.IsDBNull(2) ? null : Convert.ToUInt32(rV.GetValue(2)),
                CodigoPapelVinculo = rV.IsDBNull(3) ? null : Convert.ToUInt32(rV.GetValue(3)),
                IdPessoaRelacionada = rV.IsDBNull(4) ? null : Convert.ToUInt32(rV.GetValue(4)),
                DataInicio = rV.IsDBNull(5) ? null : DateOnly.FromDateTime(rV.GetDateTime(5)),
                DataFim = rV.IsDBNull(6) ? null : DateOnly.FromDateTime(rV.GetDateTime(6)),
                IdPessoa = idPessoa,
                Responsavel = rV.IsDBNull(7) ? (byte)0 : Convert.ToByte(rV.GetValue(7)),
            };
            vinculos.Add(v);
            var ativo = PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje);
            Console.WriteLine(
                $"  IdVinculo={v.IdVinculo} condo={v.IdCondominio} unidade={v.IdUnidade} " +
                $"papel={v.CodigoPapelVinculo} rel={v.IdPessoaRelacionada} " +
                $"ini={v.DataInicio:yyyy-MM-dd} fim={(v.DataFim.HasValue ? v.DataFim.Value.ToString("yyyy-MM-dd") : "null")} " +
                $"ativo={ativo} resp={v.Responsavel}");
        }

        await rV.CloseAsync();

        var porCondo = vinculos
            .Where(v => v.IdCondominio is uint)
            .GroupBy(v => v.IdCondominio!.Value);

        foreach (var g in porCondo)
        {
            var idCondominio = g.Key;
            var ativos = g.Where(v => PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje)).ToList();
            var idsPj = FinanceiroUnidadeElegibilidade.IdsPessoaJuridicaRepresentadas(ativos);

            List<PessoaVinculo> propPj = [];
            if (idsPj.Count > 0)
            {
                var inList = string.Join(",", idsPj);
                var sqlPj = $"""
                    SELECT pv.IdPessoa, pv.IdUnidade, pv.CodigoPapelVinculo, pv.DataInicio, pv.DataFim
                    FROM PessoaVinculo pv
                    WHERE pv.IdCondominio = @condo
                      AND pv.IdPessoa IN ({inList})
                      AND pv.IdUnidade IS NOT NULL
                      AND pv.CodigoPapelVinculo = 1
                    """;
                await using var cmdPj = new MySqlCommand(sqlPj, conn);
                cmdPj.Parameters.AddWithValue("@condo", idCondominio);
                await using var rPj = await cmdPj.ExecuteReaderAsync();
                while (await rPj.ReadAsync())
                {
                    propPj.Add(new PessoaVinculo
                    {
                        IdPessoa = Convert.ToUInt32(rPj.GetValue(0)),
                        IdCondominio = idCondominio,
                        IdUnidade = Convert.ToUInt32(rPj.GetValue(1)),
                        CodigoPapelVinculo = Convert.ToUInt32(rPj.GetValue(2)),
                        DataInicio = rPj.IsDBNull(3) ? null : DateOnly.FromDateTime(rPj.GetDateTime(3)),
                        DataFim = rPj.IsDBNull(4) ? null : DateOnly.FromDateTime(rPj.GetDateTime(4)),
                    });
                }
            }

            var unidades = ativos
                .Where(v => v.IdUnidade is uint)
                .Select(v => v.IdUnidade!.Value)
                .Distinct()
                .OrderBy(x => x);

            Console.WriteLine($"-- elegibilidade financeira condo={idCondominio} --");
            foreach (var idUnidade in unidades)
            {
                var pode = FinanceiroUnidadeElegibilidade.PodeVerFinanceiroUnidade(
                    idUnidade, ativos, propPj);
                Console.WriteLine($"  IdUnidade={idUnidade} podeVerFinanceiroUnidade={pode}");
            }
        }
    }
}