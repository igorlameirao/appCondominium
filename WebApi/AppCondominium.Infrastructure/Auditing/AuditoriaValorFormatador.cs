using System.Globalization;
using System.Text.Json;
using AppCondominium.Domain.Enums;

namespace AppCondominium.Infrastructure.Auditing;

internal static class AuditoriaValorFormatador
{
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    public static string FormatarEscalar(JsonElement el) => el.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => "—",
        JsonValueKind.True => "Sim",
        JsonValueKind.False => "Não",
        JsonValueKind.String => FormatarString(el.GetString()),
        JsonValueKind.Number => FormatarNumero(el),
        _ => el.GetRawText()
    };

    public static string FormatarComCampo(
        string nomeCampo,
        JsonElement el,
        AuditoriaDadosFkCache? cache,
        string? entidade = null)
    {
        if (cache?.TryFormat(nomeCampo, el, out var resolvido) == true)
            return resolvido!;

        if (el.ValueKind == JsonValueKind.String)
        {
            var s = el.GetString();
            if (TryFormatarEnumPorEntidade(entidade, nomeCampo, s, out var enumStr))
                return enumStr;
            if (TryFormatarEnumConhecidoPorString(nomeCampo, s, out var enumStrCampo))
                return enumStrCampo;
            if (TryFormatarStringComoBooleano(s, out var boolPt))
                return boolPt;
            if (TryFormatarStringComoData(s, out var dataPt))
                return dataPt;
        }

        if (el.ValueKind == JsonValueKind.Number
            && TryFormatarEnumPorEntidade(entidade, nomeCampo, el, out var enumEntPt))
            return enumEntPt;

        if (el.ValueKind == JsonValueKind.Number && TryFormatarEnumConhecido(nomeCampo, el, out var enumPt))
            return enumPt;

        return FormatarEscalar(el);
    }

    private static string FormatarString(string? s)
    {
        if (string.IsNullOrWhiteSpace(s))
            return "—";
        if (TryFormatarStringComoBooleano(s, out var boolPt))
            return boolPt;
        if (TryFormatarStringComoData(s, out var dataPt))
            return dataPt;
        return s;
    }

    private static string FormatarNumero(JsonElement el)
    {
        if (el.TryGetInt64(out var inteiro))
            return inteiro.ToString(PtBr);
        return el.GetRawText();
    }

    private static bool TryFormatarStringComoBooleano(string? s, out string resultado)
    {
        resultado = "";
        if (string.IsNullOrWhiteSpace(s))
            return false;
        if (string.Equals(s, "true", StringComparison.OrdinalIgnoreCase) || s == "1")
        {
            resultado = "Sim";
            return true;
        }
        if (string.Equals(s, "false", StringComparison.OrdinalIgnoreCase) || s == "0")
        {
            resultado = "Não";
            return true;
        }
        return false;
    }

    private static bool TryFormatarStringComoData(string? s, out string resultado)
    {
        resultado = "";
        if (string.IsNullOrWhiteSpace(s))
            return false;

        if (DateTime.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dt)
            || DateTime.TryParse(s, PtBr, DateTimeStyles.None, out dt))
        {
            resultado = dt.TimeOfDay == TimeSpan.Zero && !s.Contains('T') && !s.Contains(':')
                ? dt.ToString("dd/MM/yyyy", PtBr)
                : dt.ToString("dd/MM/yyyy HH:mm:ss", PtBr);
            return true;
        }

        if (DateOnly.TryParse(s, CultureInfo.InvariantCulture, out var d)
            || DateOnly.TryParse(s, PtBr, out d))
        {
            resultado = d.ToString("dd/MM/yyyy", PtBr);
            return true;
        }

        return false;
    }

    private static bool TryFormatarEnumConhecido(string nomeCampo, JsonElement el, out string resultado)
    {
        resultado = "";
        if (!el.TryGetInt32(out var n))
            return false;

        if (nomeCampo.Equals("Origem", StringComparison.OrdinalIgnoreCase))
        {
            resultado = n switch
            {
                1 => "Web",
                2 => "App",
                3 => "Api",
                4 => "Processo interno",
                _ => n.ToString(PtBr)
            };
            return true;
        }

        if (nomeCampo.Equals("TipoOperacao", StringComparison.OrdinalIgnoreCase))
        {
            resultado = n switch
            {
                1 => "Inclusão",
                2 => "Alteração",
                3 => "Exclusão",
                4 => "Ação de negócio",
                _ => n.ToString(PtBr)
            };
            return true;
        }

        if (nomeCampo.Equals("EscopoPapel", StringComparison.OrdinalIgnoreCase))
        {
            resultado = n switch
            {
                1 => "Condomínio",
                2 => "Unidade",
                3 => "Pessoa",
                _ => n.ToString(PtBr)
            };
            return true;
        }

        if (nomeCampo.Equals("finalidadeEntrada", StringComparison.OrdinalIgnoreCase)
            || nomeCampo.Equals("FinalidadeEntrada", StringComparison.OrdinalIgnoreCase))
        {
            resultado = RotuloFinalidadeEntrada(n);
            return true;
        }

        if (nomeCampo.Equals("modoControleLimiteVagas", StringComparison.OrdinalIgnoreCase)
            || nomeCampo.Equals("ModoControleLimiteVagas", StringComparison.OrdinalIgnoreCase))
        {
            resultado = RotuloModoControleLimiteVagas(n);
            return true;
        }

        return false;
    }

    private static bool TryFormatarEnumConhecidoPorString(string nomeCampo, string? valorTexto, out string resultado)
    {
        resultado = "";
        if (string.IsNullOrWhiteSpace(valorTexto)
            || !int.TryParse(valorTexto, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n))
            return false;

        using var doc = JsonDocument.Parse(n.ToString(CultureInfo.InvariantCulture));
        return TryFormatarEnumConhecido(nomeCampo, doc.RootElement, out resultado);
    }

    private static string RotuloFinalidadeEntrada(int n) =>
        Enum.IsDefined(typeof(FinalidadeEntradaVeiculoCodigo), (byte)n)
            ? (FinalidadeEntradaVeiculoCodigo)(byte)n switch
            {
                FinalidadeEntradaVeiculoCodigo.Morador => "Morador",
                FinalidadeEntradaVeiculoCodigo.ProprietarioNaoResidente => "Proprietário não residente",
                FinalidadeEntradaVeiculoCodigo.Visitante => "Visitante",
                FinalidadeEntradaVeiculoCodigo.PrestadorServico => "Prestador de serviço",
                FinalidadeEntradaVeiculoCodigo.ColaboradorCondominio => "Colaborador do condomínio",
                FinalidadeEntradaVeiculoCodigo.VeiculoCondominio => "Veículo do condomínio",
                _ => n.ToString(PtBr)
            }
            : n.ToString(PtBr);

    private static string RotuloModoControleLimiteVagas(int n) =>
        Enum.IsDefined(typeof(ModoControleLimiteVagasCodigo), (byte)n)
            ? (ModoControleLimiteVagasCodigo)(byte)n switch
            {
                ModoControleLimiteVagasCodigo.NaoControlar => "Não controlar",
                ModoControleLimiteVagasCodigo.Alertar => "Alertar",
                ModoControleLimiteVagasCodigo.Bloquear => "Bloquear",
                _ => n.ToString(PtBr)
            }
            : n.ToString(PtBr);

    private static bool TryFormatarEnumPorEntidade(string? entidade, string nomeCampo, JsonElement el, out string resultado)
    {
        resultado = "";
        if (!string.Equals(entidade, "Vaga", StringComparison.OrdinalIgnoreCase)
            || !nomeCampo.Equals("Status", StringComparison.OrdinalIgnoreCase))
            return false;

        if (!el.TryGetInt32(out var n) || n is < byte.MinValue or > byte.MaxValue)
            return false;

        var codigo = (byte)n;
        if (!Enum.IsDefined(typeof(VagaStatusCodigo), codigo))
            return false;

        resultado = ((VagaStatusCodigo)codigo) switch
        {
            VagaStatusCodigo.Ativo => "Ativo",
            VagaStatusCodigo.Inativo => "Inativo",
            VagaStatusCodigo.Interditada => "Interditada",
            _ => n.ToString(PtBr)
        };
        return true;
    }

    private static bool TryFormatarEnumPorEntidade(string? entidade, string nomeCampo, string? valorTexto, out string resultado)
    {
        resultado = "";
        if (string.IsNullOrWhiteSpace(valorTexto)
            || !string.Equals(entidade, "Vaga", StringComparison.OrdinalIgnoreCase)
            || !nomeCampo.Equals("Status", StringComparison.OrdinalIgnoreCase))
            return false;

        if (!int.TryParse(valorTexto, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n)
            || n is < byte.MinValue or > byte.MaxValue)
            return false;

        using var doc = JsonDocument.Parse(n.ToString(CultureInfo.InvariantCulture));
        return TryFormatarEnumPorEntidade(entidade, nomeCampo, doc.RootElement, out resultado);
    }

    public static bool TryLerUInt(JsonElement el, out uint valor)
    {
        valor = 0;
        switch (el.ValueKind)
        {
            case JsonValueKind.Number when el.TryGetUInt32(out var u):
                valor = u;
                return true;
            case JsonValueKind.String when uint.TryParse(el.GetString(), out var parsed):
                valor = parsed;
                return true;
            default:
                return false;
        }
    }
}