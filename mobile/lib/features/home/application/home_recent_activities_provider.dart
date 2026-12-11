import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/router.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../chamados/data/chamado_codigos.dart';
import '../../chamados/data/chamado_models.dart';
import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../encomendas/application/encomenda_periodo_retirada.dart';
import '../../encomendas/data/encomenda_models.dart';
import '../../encomendas/data/encomenda_repository.dart';
import '../../notifications/application/chamado_notificacao_providers.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../domain/models/home_models.dart';

String _formatDateTimeHome(DateTime dt) {
  final local = dt.toLocal();
  final hh = local.hour.toString().padLeft(2, '0');
  final mm = local.minute.toString().padLeft(2, '0');
  return '${local.day.toString().padLeft(2, '0')}/'
      '${local.month.toString().padLeft(2, '0')}/'
      '${local.year} · $hh:$mm';
}

HomeActivityItem? _encomendaRecebida(GuardaEncomendaResumo item) {
  final entrada = item.dataHoraEntrada;
  if (entrada == null) return null;
  final titulo = item.codigoEncomenda ?? 'Encomenda recebida';
  final transportadora = item.transportadora?.trim();
  final descricao = transportadora != null && transportadora.isNotEmpty
      ? 'Recebida na portaria · $transportadora'
      : 'Recebida na portaria';
  return HomeActivityItem(
    id: 'enc-rec-${item.idGuardaEncomenda}',
    kind: HomeActivityKind.encomendaRecebida,
    title: titulo,
    description: descricao,
    occurredAt: entrada,
    routePath: AppRoute.encomendasLista.listaComExpansaoFor(
      item.idGuardaEncomenda,
    ),
  );
}

HomeActivityItem? _encomendaRetirada(GuardaEncomendaResumo item) {
  final retirada = item.dataHoraRetirada;
  if (retirada == null) return null;
  final titulo = item.codigoEncomenda ?? 'Encomenda retirada';
  return HomeActivityItem(
    id: 'enc-ret-${item.idGuardaEncomenda}',
    kind: HomeActivityKind.encomendaRetirada,
    title: titulo,
    description: 'Retirada confirmada',
    occurredAt: retirada,
    routePath: AppRoute.encomendasLista.listaComExpansaoFor(
      item.idGuardaEncomenda,
    ),
  );
}

HomeActivityItem _chamadoAtividade(ChamadoResumo item) {
  final concluido = item.situacao == ChamadoCodigos.situacaoFinalizado;
  final kind = concluido
      ? HomeActivityKind.chamadoConcluido
      : HomeActivityKind.chamadoAtualizado;
  final titulo = item.assunto.isNotEmpty ? item.assunto : item.protocolo;
  final situacao = rotuloSituacaoChamado(item.situacao);
  final descricao = concluido
      ? 'Chamado concluído · $situacao'
      : 'Atualização no chamado · $situacao';
  return HomeActivityItem(
    id: 'cham-${item.idChamado}-${item.dataHoraUltimaMovimentacao.toUtc().millisecondsSinceEpoch}',
    kind: kind,
    title: titulo,
    description: descricao,
    occurredAt: item.dataHoraUltimaMovimentacao,
    routePath: AppRoute.chamadoDetalhe.chamadoMoradorFor(item.idChamado),
  );
}

List<HomeActivityItem> mergeOrdenarAtividades(Iterable<HomeActivityItem> fontes) {
  final lista = fontes.toList(growable: true)
    ..sort((a, b) => b.occurredAt.compareTo(a.occurredAt));
  return lista;
}

final homeRecentActivitiesAsyncProvider =
    FutureProvider<List<HomeActivityItem>>((ref) async {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return const [];

  ref.watch(tenantContextGenerationProvider);

  final pendentes =
      await ref.watch(encomendasMoradorPendentesProvider.future);
  final chamados =
      await ref.watch(chamadoMoradorNotificacoesListaProvider.future);

  // API exige retiradaDe/retiradaAte na listagem paginada de retiradas (400 sem período).
  final intervaloRetiradas = calcularIntervaloRetirada(
    preset: PeriodoRetiradaPreset.ultimos90Dias,
  );
  var retiradasItens = const <GuardaEncomendaResumo>[];
  try {
    final retiradas =
        await ref.read(encomendaRepositoryProvider).listarMoradorPaginado(
              situacao: SituacaoEncomendaCodigos.retirado,
              page: 1,
              pageSize: 8,
              retiradaDe: intervaloRetiradas.inicioUtc,
              retiradaAte: intervaloRetiradas.fimUtc,
            );
    retiradasItens = retiradas.itens;
  } catch (_) {
    // Mantém pendentes e chamados se a listagem de retiradas falhar pontualmente.
  }

  final atividades = <HomeActivityItem>[
    for (final enc in pendentes)
      if (_encomendaRecebida(enc) case final item?) item,
    for (final enc in retiradasItens)
      if (_encomendaRetirada(enc) case final item?) item,
    for (final cham in chamados) _chamadoAtividade(cham),
  ];

  return mergeOrdenarAtividades(atividades);
});

/// Formatação compartilhada entre seção e listagem.
String formatHomeActivityTimestamp(DateTime occurredAt) =>
    _formatDateTimeHome(occurredAt);