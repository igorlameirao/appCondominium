import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/security/jwt_payload.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/encomenda_autorizacao_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_morador_providers.dart';

final encomendaAutorizacoesMoradorProvider =
    FutureProvider<List<EncomendaAutorizacaoRetirada>>((ref) async {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return const [];

  ref.watch(tenantContextGenerationProvider);
  return ref.read(encomendaRepositoryProvider).listarAutorizacoesMorador();
});

class MoradorVinculoConcedenteOption {
  const MoradorVinculoConcedenteOption({
    required this.idVinculo,
    required this.rotulo,
  });

  final int idVinculo;
  final String rotulo;
}

/// Vínculos de morador ativos no condomínio (fonte: GET /api/auth/minhas-unidades).
final moradorVinculosConcedenteProvider =
    FutureProvider<List<MoradorVinculoConcedenteOption>>((ref) async {
  ref.watch(tenantContextGenerationProvider);

  final unidades = await ref.watch(minhasUnidadesProvider.future);

  return unidades
      .where((u) => u.idVinculo != null)
      .map(
        (u) => MoradorVinculoConcedenteOption(
          idVinculo: u.idVinculo!,
          rotulo: u.descricao,
        ),
      )
      .toList()
    ..sort((a, b) => a.rotulo.compareTo(b.rotulo));
});

int? idPessoaSessaoAtual(WidgetRef ref) {
  final token = ref.read(authSessionProvider).token;
  if (token == null) return null;
  return JwtPayload.fromToken(token)?.idPessoa;
}

bool moradorPodeRevogarAutorizacao(
  EncomendaAutorizacaoRetirada auth,
  int? idPessoaAtual,
) {
  if (idPessoaAtual == null) return false;
  if (auth.situacao != SituacaoAutorizacaoRetiradaCodigos.ativa) return false;
  return auth.idPessoaCriador == idPessoaAtual;
}

/// Autorizações pontuais ativas vinculadas a uma encomenda.
List<EncomendaAutorizacaoRetirada> autorizacoesPontuaisDaEncomenda(
  List<EncomendaAutorizacaoRetirada> todas,
  int idGuardaEncomenda,
) {
  final agora = DateTime.now().toUtc();
  return todas
      .where(
        (a) =>
            a.isPontual &&
            a.idGuardaEncomenda == idGuardaEncomenda &&
            a.estaVigenteAgora(agora),
      )
      .toList();
}

void invalidarCachesAutorizacaoEncomenda(
  WidgetRef ref, {
  int? idGuardaEncomenda,
  Iterable<int>? idsGuardaEncomenda,
}) {
  ref.invalidate(encomendaAutorizacoesMoradorProvider);
  ref.invalidate(moradorVinculosConcedenteProvider);
  final ids = idsGuardaEncomenda ??
      (idGuardaEncomenda != null ? <int>[idGuardaEncomenda] : null);
  if (ids != null) {
    for (final id in ids) {
      ref.invalidate(encomendaDetalheProvider(id));
    }
  }
}