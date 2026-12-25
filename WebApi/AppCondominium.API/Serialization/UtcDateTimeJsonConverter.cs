using System.Text.Json;
using System.Text.Json.Serialization;

namespace AppCondominium.API.Serialization;

/// <summary>
/// UTC verdadeiro com sufixo Z; horários de operação local (Kind Unspecified, típico MySQL DATETIME) sem offset — relógio civil da portaria.
/// </summary>
public sealed class UtcDateTimeJsonConverter : JsonConverter<DateTime>
{
    private const string LocalFormat = "yyyy-MM-dd'T'HH:mm:ss.fff";

    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var s = reader.GetString();
        if (string.IsNullOrWhiteSpace(s)) return default;
        if (s.EndsWith("Z", StringComparison.OrdinalIgnoreCase)
            && DateTime.TryParse(s, null, System.Globalization.DateTimeStyles.RoundtripKind, out var utc))
        {
            return utc.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(utc, DateTimeKind.Utc)
                : utc.ToUniversalTime();
        }

        if (DateTime.TryParse(s, null, System.Globalization.DateTimeStyles.AssumeLocal, out var local))
            return DateTime.SpecifyKind(local, DateTimeKind.Unspecified);

        return default;
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
    {
        switch (value.Kind)
        {
            case DateTimeKind.Utc:
                writer.WriteStringValue(value.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'"));
                break;
            case DateTimeKind.Local:
                writer.WriteStringValue(value.ToString(LocalFormat));
                break;
            default:
                writer.WriteStringValue(value.ToString(LocalFormat));
                break;
        }
    }
}

public sealed class NullableUtcDateTimeJsonConverter : JsonConverter<DateTime?>
{
    private static readonly UtcDateTimeJsonConverter Inner = new();

    public override DateTime? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null) return null;
        return Inner.Read(ref reader, typeof(DateTime), options);
    }

    public override void Write(Utf8JsonWriter writer, DateTime? value, JsonSerializerOptions options)
    {
        if (value is null)
        {
            writer.WriteNullValue();
            return;
        }
        Inner.Write(writer, value.Value, options);
    }
}