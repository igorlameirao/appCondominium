/// Extrai candidatos a placa brasileira (antiga e Mercosul) sem substituir ambiguidades.
class PlacaBrasilParser {
  static final _antiga = RegExp(r'[A-Z]{3}[0-9]{4}');
  static final _mercosul = RegExp(r'[A-Z]{3}[0-9][A-Z][0-9]{2}');

  static List<String> extrairCandidatos(Iterable<String> linhasOcr) {
    final encontrados = <String>{};
    for (final linha in linhasOcr) {
      _extrairDeTexto(linha, encontrados);
    }
    return encontrados.toList();
  }

  static void _extrairDeTexto(String texto, Set<String> destino) {
    final upper = texto.toUpperCase();
    final compacto = upper.replaceAll(RegExp(r'[^A-Z0-9]'), '');
    for (final re in [_antiga, _mercosul]) {
      for (final m in re.allMatches(compacto)) {
        destino.add(m.group(0)!);
      }
    }
    final tokens = upper.split(RegExp(r'[^A-Z0-9]+'));
    for (final token in tokens) {
      if (token.length < 7) continue;
      for (final re in [_antiga, _mercosul]) {
        for (final m in re.allMatches(token)) {
          destino.add(m.group(0)!);
        }
      }
    }
  }

  static bool ehFormatoPlacaPadrao(String valor) {
    final c = valor.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');
    return _antiga.hasMatch(c) || _mercosul.hasMatch(c);
  }

  static String sanitizarEntradaManual(String valor) =>
      valor.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');
}