import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_session_notifier.dart';
import '../../auth/data/models/auth_dtos.dart';
import '../../units/application/selected_unit_notifier.dart';

bool vinculosIniciaisPendentesParaTrocaContexto(
  AsyncValue<List<CondominioVinculoDto>> vinculos,
) {
  return vinculos.isLoading && !vinculos.hasValue;
}

bool unidadesIniciaisPendentesParaTrocaContexto(
  AsyncValue<List<MinhaUnidadeDto>> unidades,
) {
  return unidades.isLoading && !unidades.hasValue;
}

/// Home ainda carregando dados necessários para troca de contexto.
final homePrincipalCarregandoParaTrocaContextoProvider =
    Provider<bool>((ref) {
  final vinculos = ref.watch(vinculosAtivosProvider);
  if (vinculosIniciaisPendentesParaTrocaContexto(vinculos)) return true;

  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return false;

  final unidades = ref.watch(minhasUnidadesProvider);
  if (unidadesIniciaisPendentesParaTrocaContexto(unidades)) return true;
  return false;
});

bool idNavDrawerTrocaContexto(String id) {
  return id == 'trocar-condominio' ||
      id == 'trocar-perfil' ||
      id == 'trocar-unidade';
}