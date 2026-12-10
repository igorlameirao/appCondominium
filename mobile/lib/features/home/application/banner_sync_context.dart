import '../../units/application/selected_unit_notifier.dart';

/// Chave de isolamento: troca de condomínio (JWT), geração de tenant ou unidade.
class BannerSyncContextKey {
  const BannerSyncContextKey({
    required this.generation,
    required this.idCondominio,
    required this.unitKey,
  });

  final int generation;
  final int idCondominio;
  final String unitKey;

  static BannerSyncContextKey fromSession({
    required int generation,
    required int idCondominio,
    required SelectedUnitState unit,
  }) {
    final u = unit.selected;
    final unitKey =
        u == null ? 'none' : '${u.idUnidade}:${u.idVinculo ?? 0}';
    return BannerSyncContextKey(
      generation: generation,
      idCondominio: idCondominio,
      unitKey: unitKey,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is BannerSyncContextKey &&
      generation == other.generation &&
      idCondominio == other.idCondominio &&
      unitKey == other.unitKey;

  @override
  int get hashCode => Object.hash(generation, idCondominio, unitKey);
}