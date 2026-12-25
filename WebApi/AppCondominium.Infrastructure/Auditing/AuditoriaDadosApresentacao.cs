using System.Text.Json;
using AppCondominium.Application.Dtos;
using AppCondominium.Domain.Enums;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Auditing;

public static class AuditoriaDadosApresentacao
{
    private static readonly HashSet<string> OmitirSempre = new(StringComparer.OrdinalIgnoreCase)
    {
        "IdAuditoria"
    };

    private static readonly HashSet<string> OmitirEmMovimentacaoVeicular = new(StringComparer.OrdinalIgnoreCase)
    {
        "IdCondominio",
        "Veiculo",
        "Unidade",
        "Condominio"
    };

    /// <summary>Ordem de exibição após o cabeçalho &quot;MOVIMENTAÇÃO&quot;.</summary>
    private static readonly string[] OrdemCamposMovimentacaoVeicular =
    [
        "IdVeiculoMovimentacao",
        "Placa",
        "IdVeiculo",
        "IdUnidade",
        "FinalidadeEntrada",
        "DataHoraEntrada",
        "IdPessoaEntrada",
        "DataHoraSaida",
        "IdPessoaSaida"
    ];

    private static readonly Dictionary<string, string> PkPorEntidade = new(StringComparer.Ordinal)
    {
        ["VeiculoTipo"] = "IdVeiculoTipo",
        ["VeiculoFabricante"] = "IdVeiculoFabricante",
        ["VeiculoModelo"] = "IdVeiculoModelo",
        ["Unidade"] = "IdUnidade",
        ["Pessoa"] = "IdPessoa",
        ["Condominio"] = "IdCondominio",
        ["PessoaVinculo"] = "IdVinculo",
        ["PerfilAcesso"] = "IdPerfil",
        ["PermissionKey"] = "IdPermissionKey",
        ["ConfiguracaoCondominio"] = "IdConfiguracao",
    };

    public static Task<IReadOnlyList<AuditoriaDadoLinhaDto>> MontarLinhasAsync(
        AppDbContext db,
        uint tenantId,
        string? dadosJson,
        TipoOperacaoAuditoria tipoOperacao,
        string entidade,
        CancellationToken ct = default) =>
        MontarLinhasInternoAsync(db, tenantId, dadosJson, tipoOperacao, entidade, ct);

    internal static async Task<IReadOnlyList<AuditoriaDadoLinhaDto>> MontarLinhasInternoAsync(
        AppDbContext db,
        uint tenantId,
        string? dadosJson,
        TipoOperacaoAuditoria tipoOperacao,
        string entidade,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dadosJson))
            return Array.Empty<AuditoriaDadoLinhaDto>();

        try
        {
            using var doc = JsonDocument.Parse(dadosJson);
            if (doc.RootElement.ValueKind != JsonValueKind.Object)
                return Array.Empty<AuditoriaDadoLinhaDto>();

            var coleta = new AuditoriaDadosFkColeta();
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (OmitirCampoApresentacao(prop.Name, entidade))
                    continue;
                if (DeveExpandirMovimentacaoVeicular(prop))
                {
                    RegistrarCamposAninhados(coleta, "movimentacao", prop.Value);
                    continue;
                }
                coleta.Registrar(prop.Name, prop.Value);
            }

            var cache = await AuditoriaDadosFkCache.CarregarAsync(db, tenantId, coleta, ct);

            var root = doc.RootElement;
            var linhas = new List<AuditoriaDadoLinhaDto>();
            var temMovimentacao =
                root.TryGetProperty("movimentacao", out var movimentacaoEl)
                && movimentacaoEl.ValueKind == JsonValueKind.Object;
            string? placaRaiz = null;
            if (root.TryGetProperty("placa", out var placaEl))
                placaRaiz = AuditoriaValorFormatador.FormatarComCampo("placa", placaEl, cache, entidade);

            if (root.TryGetProperty("justificativa", out var justificativaEl))
            {
                linhas.Add(new AuditoriaDadoLinhaDto
                {
                    Campo = RotuloCampo("justificativa", entidade),
                    Valor = AuditoriaValorFormatador.FormatarComCampo("justificativa", justificativaEl, cache, entidade)
                });
            }

            foreach (var prop in root.EnumerateObject().OrderBy(p => p.Name, StringComparer.Ordinal))
            {
                if (OmitirCampoApresentacao(prop.Name, entidade))
                    continue;
                if (prop.Name.Equals("justificativa", StringComparison.OrdinalIgnoreCase))
                    continue;
                if (DeveExpandirMovimentacaoVeicular(prop))
                    continue;
                if (temMovimentacao && prop.Name.Equals("placa", StringComparison.OrdinalIgnoreCase))
                    continue;

                if (tipoOperacao == TipoOperacaoAuditoria.Alteracao && TryLerAlteracao(prop, entidade, cache, out var anterior, out var novo))
                {
                    linhas.Add(new AuditoriaDadoLinhaDto
                    {
                        Campo = RotuloCampo(prop.Name, entidade),
                        ValorAnterior = anterior,
                        ValorNovo = novo
                    });
                    continue;
                }

                linhas.Add(new AuditoriaDadoLinhaDto
                {
                    Campo = RotuloCampo(prop.Name, entidade),
                    Valor = AuditoriaValorFormatador.FormatarComCampo(prop.Name, prop.Value, cache, entidade)
                });
            }

            if (temMovimentacao)
                AdicionarSecaoMovimentacaoVeicular(linhas, movimentacaoEl, placaRaiz, cache, entidade);

            return linhas;
        }
        catch (JsonException)
        {
            return Array.Empty<AuditoriaDadoLinhaDto>();
        }
    }

    private static bool DeveExpandirMovimentacaoVeicular(JsonProperty prop) =>
        prop.Name.Equals("movimentacao", StringComparison.OrdinalIgnoreCase)
        && prop.Value.ValueKind == JsonValueKind.Object;

    private static void AdicionarSecaoMovimentacaoVeicular(
        List<AuditoriaDadoLinhaDto> linhas,
        JsonElement movimentacao,
        string? placaRaiz,
        AuditoriaDadosFkCache cache,
        string entidade)
    {
        linhas.Add(new AuditoriaDadoLinhaDto { Campo = "MOVIMENTAÇÃO", Valor = "" });

        var props = movimentacao.EnumerateObject().ToDictionary(p => p.Name, p => p.Value, StringComparer.OrdinalIgnoreCase);

        foreach (var nomeCampo in OrdemCamposMovimentacaoVeicular)
        {
            if (nomeCampo.Equals("Placa", StringComparison.OrdinalIgnoreCase))
            {
                if (!string.IsNullOrWhiteSpace(placaRaiz) && placaRaiz != "—")
                {
                    linhas.Add(new AuditoriaDadoLinhaDto
                    {
                        Campo = AuditoriaCampoRotulos.Propriedade("Placa"),
                        Valor = placaRaiz
                    });
                }
                continue;
            }

            if (!props.TryGetValue(nomeCampo, out var valor))
                continue;
            if (OmitirEmMovimentacaoVeicular.Contains(nomeCampo))
                continue;

            var rotulo = nomeCampo.Equals("IdVeiculo", StringComparison.OrdinalIgnoreCase)
                ? AuditoriaCampoRotulos.Propriedade("IdVeiculo")
                : RotuloCampo(nomeCampo, entidade);
            var texto = AuditoriaValorFormatador.FormatarComCampo(nomeCampo, valor, cache, entidade);
            linhas.Add(new AuditoriaDadoLinhaDto { Campo = rotulo, Valor = texto });
        }

        foreach (var sub in props.OrderBy(p => p.Key, StringComparer.Ordinal))
        {
            if (OrdemCamposMovimentacaoVeicular.Contains(sub.Key, StringComparer.OrdinalIgnoreCase))
                continue;
            if (OmitirEmMovimentacaoVeicular.Contains(sub.Key))
                continue;
            if (OmitirCampoApresentacao(sub.Key, entidade))
                continue;
            linhas.Add(new AuditoriaDadoLinhaDto
            {
                Campo = RotuloCampo(sub.Key, entidade),
                Valor = AuditoriaValorFormatador.FormatarComCampo(sub.Key, sub.Value, cache, entidade)
            });
        }
    }

    private static void RegistrarCamposAninhados(AuditoriaDadosFkColeta coleta, string prefixo, JsonElement objeto)
    {
        if (objeto.ValueKind != JsonValueKind.Object) return;
        foreach (var sub in objeto.EnumerateObject())
            coleta.Registrar($"{prefixo}.{sub.Name}", sub.Value);
    }

    private static bool OmitirCampoApresentacao(string chave, string entidade)
    {
        if (OmitirSempre.Contains(chave))
            return true;
        if (PkPorEntidade.TryGetValue(entidade, out var pk) && chave.Equals(pk, StringComparison.OrdinalIgnoreCase))
            return true;
        var nome = chave.Contains('.') ? chave[(chave.LastIndexOf('.') + 1)..] : chave;
        return PkPorEntidade.TryGetValue(entidade, out pk) && nome.Equals(pk, StringComparison.OrdinalIgnoreCase);
    }

    private static bool TryLerAlteracao(JsonProperty prop, string entidade, AuditoriaDadosFkCache cache, out string anterior, out string novo)
    {
        anterior = "";
        novo = "";
        if (prop.Value.ValueKind != JsonValueKind.Object)
            return false;

        var temDe = false;
        var temPara = false;
        foreach (var p in prop.Value.EnumerateObject())
        {
            if (string.Equals(p.Name, "de", StringComparison.OrdinalIgnoreCase))
            {
                anterior = AuditoriaValorFormatador.FormatarComCampo(prop.Name, p.Value, cache, entidade);
                temDe = true;
            }
            else if (string.Equals(p.Name, "para", StringComparison.OrdinalIgnoreCase))
            {
                novo = AuditoriaValorFormatador.FormatarComCampo(prop.Name, p.Value, cache, entidade);
                temPara = true;
            }
        }

        return temDe || temPara;
    }

    private static string RotuloCampo(string chave, string entidade)
    {
        var nome = chave;
        var prefixo = "";
        var idx = chave.IndexOf('.');
        if (idx > 0)
        {
            prefixo = AuditoriaCampoRotulos.EntidadeOuProprio(chave[..idx]) + " — ";
            nome = chave[(idx + 1)..];
        }

        return prefixo + AuditoriaCampoRotulos.Propriedade(nome);
    }
}