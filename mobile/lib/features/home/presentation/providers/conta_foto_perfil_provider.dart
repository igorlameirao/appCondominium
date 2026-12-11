import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../auth/application/auth_session_notifier.dart';
import '../../../conta/data/conta_repository.dart';
import '../../../units/application/selected_unit_notifier.dart';

final contaFotoPerfilProvider = FutureProvider<Uint8List?>((ref) async {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return null;

  ref.watch(tenantContextGenerationProvider);

  final repo = ref.read(contaRepositoryProvider);
  final perfil = await repo.obterPerfil();
  if (!perfil.temFoto) return null;
  return repo.baixarFotoPerfil();
});