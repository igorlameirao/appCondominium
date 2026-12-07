import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../app/theme/theme_mode_controller.dart';

final chamadoNotificacaoVisualizadaStoreProvider =
    Provider<ChamadoNotificacaoVisualizadaStore>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  return ChamadoNotificacaoVisualizadaStore(prefs);
});

/// Última movimentação já vista por chamado (por dispositivo), para badge do sino.
class ChamadoNotificacaoVisualizadaStore {
  ChamadoNotificacaoVisualizadaStore(this._prefs);

  final SharedPreferences _prefs;

  static String _key(int idPessoa, int idCondominio) =>
      'cham_notif_visto_${idPessoa}_$idCondominio';

  Map<int, String> readVistas({
    required int idPessoa,
    required int idCondominio,
  }) {
    final raw = _prefs.getStringList(_key(idPessoa, idCondominio)) ?? const [];
    final map = <int, String>{};
    for (final entry in raw) {
      final parts = entry.split('|');
      if (parts.length != 2) continue;
      final id = int.tryParse(parts[0]);
      if (id != null && parts[1].isNotEmpty) map[id] = parts[1];
    }
    return map;
  }

  Future<void> marcarVisto({
    required int idPessoa,
    required int idCondominio,
    required int idChamado,
    required DateTime dataHoraUltimaMovimentacao,
  }) async {
    final iso = dataHoraUltimaMovimentacao.toUtc().toIso8601String();
    final map = readVistas(idPessoa: idPessoa, idCondominio: idCondominio);
    if (map[idChamado] == iso) return;
    map[idChamado] = iso;
    await _persistir(idPessoa, idCondominio, map);
  }

  Future<void> marcarTodos({
    required int idPessoa,
    required int idCondominio,
    required Iterable<({int idChamado, DateTime dataHoraUltimaMovimentacao})> itens,
  }) async {
    final map = readVistas(idPessoa: idPessoa, idCondominio: idCondominio);
    var alterou = false;
    for (final item in itens) {
      final iso = item.dataHoraUltimaMovimentacao.toUtc().toIso8601String();
      if (map[item.idChamado] != iso) {
        map[item.idChamado] = iso;
        alterou = true;
      }
    }
    if (!alterou) return;
    await _persistir(idPessoa, idCondominio, map);
  }

  Future<void> _persistir(
    int idPessoa,
    int idCondominio,
    Map<int, String> map,
  ) async {
    final encoded = map.entries
        .map((e) => '${e.key}|${e.value}')
        .toList(growable: false);
    await _prefs.setStringList(_key(idPessoa, idCondominio), encoded);
  }
}

bool chamadoTemAtualizacaoNaoLida({
  required DateTime dataHoraUltimaMovimentacao,
  required Map<int, String> vistas,
  required int idChamado,
}) {
  final visto = vistas[idChamado];
  if (visto == null) return true;
  final parsed = DateTime.tryParse(visto);
  if (parsed == null) return true;
  return dataHoraUltimaMovimentacao.toUtc().isAfter(parsed.toUtc());
}