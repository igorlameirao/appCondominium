/// Parsing de instantes da API .NET (UTC em banco; JSON com ou sem sufixo Z).
DateTime? parseInstanteApiUtc(dynamic value) {
  if (value == null) return null;
  final raw = value.toString().trim();
  if (raw.isEmpty) return null;

  final hasOffset =
      raw.endsWith('Z') || RegExp(r'[+-]\d{2}:\d{2}$').hasMatch(raw);
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return null;

  if (hasOffset) return parsed.toUtc();
  return DateTime.utc(
    parsed.year,
    parsed.month,
    parsed.day,
    parsed.hour,
    parsed.minute,
    parsed.second,
    parsed.millisecond,
    parsed.microsecond,
  );
}