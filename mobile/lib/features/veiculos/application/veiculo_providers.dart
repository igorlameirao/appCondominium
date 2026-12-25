import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_session_notifier.dart';
import '../../lookup/data/cadastro_lookup_models.dart';
import '../../lookup/data/cadastro_lookup_repository.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/veiculo_models.dart';
import '../data/veiculo_repository.dart';
import 'veiculo_consulta_notifiers.dart';

export 'veiculo_consulta_notifiers.dart';

final veiculosMoradorProvider =
    FutureProvider.autoDispose<List<VeiculoMoradorResumo>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  ref.watch(authSessionProvider);
  final unit = ref.watch(selectedUnitProvider).selected;
  final idUnidade = unit?.idUnidade;
  if (idUnidade == null) return [];
  return ref.read(veiculoMoradorRepositoryProvider).listarVeiculos(idUnidade);
});

final vagasMoradorProvider =
    FutureProvider.autoDispose<List<VagaMoradorResumo>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  ref.watch(authSessionProvider);
  final unit = ref.watch(selectedUnitProvider).selected;
  final idUnidade = unit?.idUnidade;
  if (idUnidade == null) return [];
  return ref.read(veiculoMoradorRepositoryProvider).listarVagas(idUnidade);
});

final veiculoPainelPortariaProvider =
    FutureProvider.autoDispose<VeiculoPainelPortaria>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  ref.watch(veiculoConsultaEpochProvider);
  return ref.read(veiculoPortariaRepositoryProvider).obterPainel();
});

final portariaUnidadesVeiculoLookupProvider =
    FutureProvider.autoDispose<List<UnidadeLookupItem>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  try {
    return await ref.read(cadastroLookupRepositoryProvider).listarUnidades();
  } catch (_) {
    return const [];
  }
});