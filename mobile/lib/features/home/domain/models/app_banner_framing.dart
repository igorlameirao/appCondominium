import 'dart:convert';

/// Enquadramento manual (escala e deslocamento) vindo de `enquadramentoImagemJson`.
class AppBannerImageFraming {
  const AppBannerImageFraming({
    this.scale = 1,
    this.offsetX = 0,
    this.offsetY = 0,
  });

  final double scale;
  final double offsetX;
  final double offsetY;

  static AppBannerImageFraming? lateralFromJson(String? json) =>
      _fromRoot(json, 'lateral');

  static AppBannerImageFraming? arteFromJson(String? json) =>
      _fromRoot(json, 'arteCompleta');

  static AppBannerImageFraming? _fromRoot(String? json, String key) {
    if (json == null || json.trim().isEmpty) return null;
    try {
      final root = jsonDecode(json);
      if (root is! Map<String, dynamic>) return null;
      final node = root[key];
      if (node is! Map<String, dynamic>) return null;
      return AppBannerImageFraming(
        scale: (node['scale'] as num?)?.toDouble() ?? 1,
        offsetX: (node['offsetX'] as num?)?.toDouble() ?? 0,
        offsetY: (node['offsetY'] as num?)?.toDouble() ?? 0,
      );
    } catch (_) {
      return null;
    }
  }
}

/// Formatos espelhando a API (`AppBannerFormato`).
abstract final class AppBannerFormato {
  static const int modeloPronto = 1;
  static const int fotoPersonalizada = 2;
  static const int arteCompleta = 3;
}

/// Destinos espelhando `AppBannerTipoDestino`.
abstract final class AppBannerTipoDestino {
  static const int nenhuma = 1;
  static const int detalhes = 2;
  static const int ampliarImagem = 3;
  static const int rotaInterna = 4;
  static const int linkExterno = 5;
}