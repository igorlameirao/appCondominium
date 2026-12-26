/// Extrai o primeiro nome para saudação na splash pós-login.
String splashPrimeiroNome(String? nomeCompleto) {
  final trimmed = nomeCompleto?.trim() ?? '';
  if (trimmed.isEmpty) return '';
  final partes =
      trimmed.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (partes.isEmpty) return '';
  final primeiro = partes.first;
  if (primeiro.length == 1) {
    return primeiro.toUpperCase();
  }
  return primeiro[0].toUpperCase() + primeiro.substring(1).toLowerCase();
}

String splashMensagemBoasVindas(String? nomeCompleto) {
  final primeiro = splashPrimeiroNome(nomeCompleto);
  if (primeiro.isEmpty) {
    return 'Bem-vindo!';
  }
  return 'Bem-vindo, $primeiro!';
}