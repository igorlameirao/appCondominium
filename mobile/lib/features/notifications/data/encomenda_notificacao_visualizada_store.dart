import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../app/theme/theme_mode_controller.dart';

final encomendaNotificacaoVisualizadaStoreProvider =
    Provider<EncomendaNotificacaoVisualizadaStore>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  return EncomendaNotificacaoVisualizadaStore(prefs);
});

/// Persistência local de encomendas já abertas pelo morador (por dispositivo).
class EncomendaNotificacaoVisualizadaStore {
  EncomendaNotificacaoVisualizadaStore(this._prefs);

  final SharedPreferences _prefs;

  static String _key(int idPessoa, int idCondominio) =>
      'encom_notif_visto_${idPessoa}_$idCondominio';

  Set<int> readVisualizadas({
    required int idPessoa,
    required int idCondominio,
  }) {
    final raw = _prefs.getStringList(_key(idPessoa, idCondominio)) ?? const [];
    return raw.map(int.tryParse).whereType<int>().toSet();
  }

  Future<void> marcarVisualizada({
    required int idPessoa,
    required int idCondominio,
    required int idGuardaEncomenda,
  }) async {
    final set = readVisualizadas(
      idPessoa: idPessoa,
      idCondominio: idCondominio,
    );
    if (set.contains(idGuardaEncomenda)) return;
    set.add(idGuardaEncomenda);
    await _persistir(idPessoa, idCondominio, set);
  }

  Future<void> marcarTodas({
    required int idPessoa,
    required int idCondominio,
    required Iterable<int> idsGuardaEncomenda,
  }) async {
    final set = readVisualizadas(
      idPessoa: idPessoa,
      idCondominio: idCondominio,
    );
    var alterou = false;
    for (final id in idsGuardaEncomenda) {
      if (set.add(id)) alterou = true;
    }
    if (!alterou) return;
    await _persistir(idPessoa, idCondominio, set);
  }

  Future<void> _persistir(int idPessoa, int idCondominio, Set<int> set) async {
    await _prefs.setStringList(
      _key(idPessoa, idCondominio),
      set.map((e) => e.toString()).toList(growable: false),
    );
  }
}