using System.Text.Json;
using AppCondominium.API.Serialization;
using Xunit;

namespace AppCondominium.API.Tests;

public class UtcDateTimeJsonConverterTests
{
  private static readonly JsonSerializerOptions Options = new()
  {
    Converters = { new UtcDateTimeJsonConverter() }
  };

  [Fact]
  public void Write_Unspecified_EmitsZuluSuffix()
  {
    var value = new DateTime(2025, 12, 6, 23, 3, 0, DateTimeKind.Unspecified);
    var json = JsonSerializer.Serialize(value, Options);
    Assert.Contains('Z', json);
    Assert.Equal("\"2025-12-06T23:03:00.000Z\"", json);
  }

  [Fact]
  public void RoundTrip_PreservesInstant()
  {
    var original = new DateTime(2025, 12, 6, 23, 3, 0, DateTimeKind.Utc);
    var json = JsonSerializer.Serialize(original, Options);
    var back = JsonSerializer.Deserialize<DateTime>(json, Options);
    Assert.Equal(original, back);
  }
}