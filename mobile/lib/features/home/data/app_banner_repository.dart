import 'dart:convert';

import 'package:dio/dio.dart';

import '../../../core/network/api_paths.dart';
import '../domain/models/app_banner_framing.dart';
import '../domain/models/home_models.dart';

class AppBannerAtivosResposta {
  const AppBannerAtivosResposta({required this.revision, required this.items});

  final int revision;
  final List<HomeFeaturedHighlight> items;
}

class AppBannerRepository {
  AppBannerRepository(this._dio);

  final Dio _dio;

  Future<AppBannerAtivosResposta> listarAtivosComRevision({
    int? codigoPapelVinculo,
    int? idPerfil,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.appBannerAtivos,
      queryParameters: {
        if (codigoPapelVinculo != null) 'codigoPapelVinculo': codigoPapelVinculo,
        if (idPerfil != null) 'idPerfil': idPerfil,
      },
    );
    final root = resp.data ?? const {};
    final revision = (root['revision'] as num?)?.toInt() ?? 0;
    final raw = root['itens'] as List<dynamic>? ?? const [];
    final items = raw.whereType<Map<String, dynamic>>().map(_mapear).toList()
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return AppBannerAtivosResposta(revision: revision, items: items);
  }

  HomeFeaturedHighlight _mapear(Map<String, dynamic> json) {
    final id = '${json['idBanner']}';
    final idNum = int.tryParse(id) ?? 0;
    final categoria = (json['codigoCategoria'] as num?)?.toInt() ?? 1;
    final formato = (json['formato'] as num?)?.toInt() ?? AppBannerFormato.modeloPronto;
    final tipoDestino =
        (json['tipoDestino'] as num?)?.toInt() ?? AppBannerTipoDestino.nenhuma;
    final enqJson = json['enquadramentoImagemJson']?.toString();
    final temLateral = json['temImagemLateral'] == true;
    final temArte = json['temArteCompleta'] == true;

    return HomeFeaturedHighlight(
      id: id,
      kind: _kind(categoria),
      categoryLabel: _rotuloCategoria(categoria),
      title: json['titulo'] as String? ?? '',
      subtitle: json['subtitulo'] as String? ?? '',
      actionLabel: _rotuloAcao(json['rotuloAcao'] as String?, tipoDestino),
      sortOrder: (json['ordemPrioridade'] as num?)?.toInt() ?? 0,
      destination: HomeHighlightDestination.comingSoon,
      formato: formato,
      tipoDestino: tipoDestino,
      destinoPayload: _payloadString(json['destinoPayload']),
      descricaoCompletaHtml: json['descricaoCompleta'] as String?,
      versaoConteudo: (json['versaoConteudo'] as num?)?.toInt() ?? 1,
      estiloVisual: (json['estiloVisual'] as num?)?.toInt() ?? 1,
      corDestaque: json['corDestaque'] as String?,
      codigoIcone: json['codigoIcone'] as String?,
      codigoCategoria: categoria,
      framingLateral: AppBannerImageFraming.lateralFromJson(enqJson),
      framingArte: AppBannerImageFraming.arteFromJson(enqJson),
      imageApiPath: temLateral && idNum > 0
          ? ApiPaths.appBannerImagem(idNum, 'lateral')
          : null,
      imageApiPathArte: temArte && idNum > 0
          ? ApiPaths.appBannerImagem(idNum, 'arte-completa')
          : null,
      dataFimUtc: _parseUtc(json['dataFim']),
      midiaLateralObjectId: json['midiaLateralObjectId']?.toString(),
      midiaArteObjectId: json['midiaArteObjectId']?.toString(),
    );
  }

  DateTime? _parseUtc(dynamic raw) {
    if (raw == null) return null;
    if (raw is! String || raw.isEmpty) return null;
    return DateTime.tryParse(raw)?.toUtc();
  }

  String? _payloadString(dynamic raw) {
    if (raw == null) return null;
    if (raw is String) return raw;
    return jsonEncode(raw);
  }

  String _rotuloAcao(String? rotulo, int tipoDestino) {
    if (rotulo != null && rotulo.trim().isNotEmpty) return rotulo.trim();
    return switch (tipoDestino) {
      AppBannerTipoDestino.detalhes => 'Ver detalhes',
      AppBannerTipoDestino.ampliarImagem => 'Ampliar imagem',
      AppBannerTipoDestino.linkExterno => 'Abrir link',
      AppBannerTipoDestino.rotaInterna => 'Continuar',
      _ => '',
    };
  }

  HomeHighlightKind _kind(int codigo) => switch (codigo) {
        2 => HomeHighlightKind.assembly,
        3 => HomeHighlightKind.maintenance,
        1 || 4 || 5 || 6 || 7 || 8 => HomeHighlightKind.announcement,
        _ => HomeHighlightKind.other,
      };

  String _rotuloCategoria(int codigo) => switch (codigo) {
        1 => 'Comunicado',
        2 => 'Assembleia',
        3 => 'Manutenção',
        4 => 'Eventos',
        5 => 'Atenção',
        6 => 'Segurança',
        7 => 'Área de lazer',
        8 => 'Personalizado',
        _ => 'Destaque',
      };
}