using System.Text.Json;
using System.Text.Json.Nodes;

namespace AppCondominium.Infrastructure.Auditing;

public static class AuditoriaSensitiveData
{
    private static readonly HashSet<string> Omitir = new(StringComparer.OrdinalIgnoreCase)
    {
        "Senha", "Password", "PasswordHash", "Token", "RefreshToken", "Secret",
        "FotoEmbedding", "ConnectionString", "DocumentoRetirante", "Jwt",
        "SmtpPassword", "ServiceAccountJson"
    };

    private static readonly HashSet<string> MascararDocumento = new(StringComparer.OrdinalIgnoreCase)
    {
        "CPFCNPJ", "Cpf", "Cnpj", "Documento"
    };

    private static readonly HashSet<string> ColunasNaoRepetir = new(StringComparer.OrdinalIgnoreCase)
    {
        "IdPessoaAtor", "IdVinculoAtor", "IdPerfilAtor", "IdCondominio",
        "Entidade", "EntidadeId", "TipoOperacao", "Acao", "DataHora", "Origem", "Ip"
    };

    /// <summary>Remove vestígios de tenant/pessoa no snapshot; não remove Nome/descrição do próprio catálogo.</summary>
    private static readonly HashSet<string> OmitirJsonCatalogoGlobalConsulta = new(StringComparer.OrdinalIgnoreCase)
    {
        "IdCondominio", "IdPessoa", "IdVinculo", "IdPerfil", "IdUnidade", "IdBloco",
        "IdPessoaAtor", "IdVinculoAtor", "IdPerfilAtor", "NomeAtor",
        "CPFCNPJ", "Email", "Telefone", "Celular"
    };

    public static string? SanitizarJson(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return json;
        try
        {
            var node = JsonNode.Parse(json);
            SanitizarNode(node);
            return node?.ToJsonString(new JsonSerializerOptions { WriteIndented = false });
        }
        catch (JsonException)
        {
            return null;
        }
    }

    /// <summary>Consulta de catálogo global compartilhado: remove vestígios de tenant/pessoa no JSON.</summary>
    public static string? SanitizarJsonCatalogoGlobalCompartilhado(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return json;
        try
        {
            var node = JsonNode.Parse(json);
            SanitizarNodeCatalogoGlobalConsulta(node);
            return node?.ToJsonString(new JsonSerializerOptions { WriteIndented = false });
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static void SanitizarNodeCatalogoGlobalConsulta(JsonNode? node)
    {
        if (node is JsonObject obj)
        {
            foreach (var key in obj.Select(p => p.Key).ToList())
            {
                if (OmitirJsonCatalogoGlobalConsulta.Contains(key)
                    || ColunasNaoRepetir.Contains(key)
                    || Omitir.Contains(key)
                    || key.StartsWith("IdPessoa", StringComparison.OrdinalIgnoreCase)
                    || key.StartsWith("IdVinculo", StringComparison.OrdinalIgnoreCase))
                {
                    obj.Remove(key);
                    continue;
                }
                SanitizarNodeCatalogoGlobalConsulta(obj[key]);
            }
        }
        else if (node is JsonArray arr)
        {
            foreach (var item in arr)
                SanitizarNodeCatalogoGlobalConsulta(item);
        }
    }

    public static Dictionary<string, object?> SanitizarMapa(IDictionary<string, object?> origem)
    {
        var dest = new Dictionary<string, object?>(StringComparer.Ordinal);
        foreach (var (chave, valor) in origem)
        {
            if (Omitir.Contains(chave) || ColunasNaoRepetir.Contains(chave))
                continue;
            if (valor is byte[] or Stream)
                continue;
            dest[chave] = MascararSeDocumento(chave, valor);
        }
        return dest;
    }

    public static object? MascararSeDocumento(string chave, object? valor)
    {
        if (!MascararDocumento.Contains(chave) || valor is not string s || string.IsNullOrWhiteSpace(s))
            return valor;
        var digits = new string(s.Where(char.IsLetterOrDigit).ToArray());
        if (digits.Length <= 4)
            return "***";
        return "***" + digits[^4..];
    }

    private static void SanitizarNode(JsonNode? node)
    {
        if (node is JsonObject obj)
        {
            foreach (var key in obj.Select(p => p.Key).ToList())
            {
                if (Omitir.Contains(key) || ColunasNaoRepetir.Contains(key))
                {
                    obj.Remove(key);
                    continue;
                }
                var child = obj[key];
                if (child is JsonValue v && v.TryGetValue<string>(out var s))
                    obj[key] = MascararSeDocumento(key, s)?.ToString();
                else
                    SanitizarNode(child);
            }
        }
        else if (node is JsonArray arr)
        {
            foreach (var item in arr)
                SanitizarNode(item);
        }
    }
}
