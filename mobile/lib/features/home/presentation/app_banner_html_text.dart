import 'package:flutter/material.dart';

/// Renderização simples de HTML permitido (negrito, itálico, parágrafos, listas).
class AppBannerHtmlText extends StatelessWidget {
  const AppBannerHtmlText({super.key, required this.html, this.style});

  final String? html;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final texto = html?.trim();
    if (texto == null || texto.isEmpty) {
      return const SizedBox.shrink();
    }
    final decodificado = _decodeHtmlEntities(texto);
    return Text.rich(
      TextSpan(children: _parse(decodificado, style ?? DefaultTextStyle.of(context).style)),
    );
  }

  static String _decodeHtmlEntities(String input) {
    const entidades = <String, String>{
      'nbsp': '\u00A0',
      'amp': '&',
      'lt': '<',
      'gt': '>',
      'quot': '"',
      'apos': "'",
      'aacute': 'á',
      'Aacute': 'Á',
      'acirc': 'â',
      'Acirc': 'Â',
      'agrave': 'à',
      'Agrave': 'À',
      'atilde': 'ã',
      'Atilde': 'Ã',
      'auml': 'ä',
      'Auml': 'Ä',
      'ccedil': 'ç',
      'Ccedil': 'Ç',
      'eacute': 'é',
      'Eacute': 'É',
      'ecirc': 'ê',
      'Ecirc': 'Ê',
      'euml': 'ë',
      'Euml': 'Ë',
      'iacute': 'í',
      'Iacute': 'Í',
      'icirc': 'î',
      'Icirc': 'Î',
      'iuml': 'ï',
      'Iuml': 'Ï',
      'oacute': 'ó',
      'Oacute': 'Ó',
      'ocirc': 'ô',
      'Ocirc': 'Ô',
      'otilde': 'õ',
      'Otilde': 'Õ',
      'ouml': 'ö',
      'Ouml': 'Ö',
      'uacute': 'ú',
      'Uacute': 'Ú',
      'ucirc': 'û',
      'Ucirc': 'Û',
      'uuml': 'ü',
      'Uuml': 'Ü',
      'ndash': '–',
      'mdash': '—',
      'hellip': '…',
      'rsquo': '’',
      'lsquo': '‘',
      'rdquo': '”',
      'ldquo': '“',
    };

    var s = input;
    for (var pass = 0; pass < 4; pass++) {
      final anterior = s;
      s = s.replaceAllMapped(RegExp(r'&#(\d+);'), (m) {
        final code = int.tryParse(m.group(1)!);
        if (code == null || code < 0 || code > 0x10FFFF) return m.group(0)!;
        return String.fromCharCode(code);
      });
      s = s.replaceAllMapped(RegExp(r'&#x([0-9a-fA-F]+);'), (m) {
        final code = int.tryParse(m.group(1)!, radix: 16);
        if (code == null || code < 0 || code > 0x10FFFF) return m.group(0)!;
        return String.fromCharCode(code);
      });
      s = s.replaceAllMapped(RegExp(r'&([a-zA-Z]+);'), (m) {
        final nome = m.group(1)!;
        return entidades[nome] ?? m.group(0)!;
      });
      if (s == anterior) break;
    }
    return s;
  }

  List<InlineSpan> _parse(String html, TextStyle base) {
    final limpo = html
        .replaceAll(RegExp(r'<(script|style)[^>]*>[\s\S]*?</\1>', caseSensitive: false), '')
        .replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'</p>', caseSensitive: false), '\n\n')
        .replaceAll(RegExp(r'<p[^>]*>', caseSensitive: false), '')
        .replaceAll(RegExp(r'</li>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'<li[^>]*>', caseSensitive: false), '• ');
    final spans = <InlineSpan>[];
    final re = RegExp(r'<(/?)(b|strong|i|em|ul|ol|li)>|([^<]+)', caseSensitive: false);
    var bold = false;
    var italic = false;
    for (final m in re.allMatches(limpo)) {
      final clos = m.group(1);
      final tag = m.group(2)?.toLowerCase();
      final text = m.group(3);
      if (tag != null) {
        if (clos == '/') {
          if (tag == 'b' || tag == 'strong') bold = false;
          if (tag == 'i' || tag == 'em') italic = false;
        } else {
          if (tag == 'b' || tag == 'strong') bold = true;
          if (tag == 'i' || tag == 'em') italic = true;
        }
        continue;
      }
      if (text == null || text.isEmpty) continue;
      spans.add(TextSpan(
        text: text,
        style: base.copyWith(
          fontWeight: bold ? FontWeight.w700 : base.fontWeight,
          fontStyle: italic ? FontStyle.italic : base.fontStyle,
        ),
      ));
    }
    if (spans.isEmpty) {
      final plano = limpo.replaceAll(RegExp(r'<[^>]+>'), '');
      if (plano.isEmpty) return spans;
      spans.add(TextSpan(text: plano, style: base));
    }
    return spans;
  }
}