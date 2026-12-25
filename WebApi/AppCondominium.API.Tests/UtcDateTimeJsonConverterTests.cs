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
  public void Write_Unspecified_EmitsWithoutZuluSuffix()
  {
    var value = new DateTime(2025, 12, 6, 9, 40, 0, DateTimeKind.Unspecified);
    var json = JsonSerializer.Serialize(value, Options);
    Assert.DoesNotContain("Z", json, StringComparison.Ordinal);
    Assert.Equal("\"2025-12-06T09:40:00.000\"", json);
  }

  [Fact]
  public void RoundTrip_Unspecified_PreservesWallClock()
  {
    var original = new DateTime(2025, 12, 6, 9, 40, 0, DateTimeKind.Unspecified);
    var json = JsonSerializer.Serialize(original, Options);
    var back = JsonSerializer.Deserialize<DateTime>(json, Options);
    Assert.Equal(original, back);
    Assert.Equal(DateTimeKind.Unspecified, back.Kind);
  }

  [Fact]
  public void Write_Local_EmitsWallClockWithoutZulu()
  {
    var value = new DateTime(2026, 12, 22, 9, 42, 0, DateTimeKind.Local);
    var json = JsonSerializer.Serialize(value, Options);
    Assert.DoesNotContain("Z", json, StringComparison.Ordinal);
    Assert.Contains("09:42", json, StringComparison.Ordinal);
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