import 'package:flutter/material.dart';

import '../../../app/router.dart';
import '../../home/domain/models/home_models.dart';
import '../data/chamado_models.dart';
import 'chamado_pendencias_util.dart';

HomePendingItem chamadoParaPendenciaHome(ChamadoResumo item) {
  final titulo = item.protocolo.isNotEmpty ? item.protocolo : item.assunto;
  final subtitulo = item.reaberturaPendente
      ? 'Reabertura pendente da sua resposta'
      : (item.seguindo && !item.ehAutor
          ? 'Chamado que você acompanha'
          : item.assunto);

  final statusLabel = item.reaberturaPendente
      ? 'Responder'
      : (item.ehAutor ? 'Ver chamado' : 'Acompanhar');

  return HomePendingItem(
    id: 'chamado-${item.idChamado}',
    title: titulo,
    subtitle: subtitulo,
    icon: Icons.support_agent_outlined,
    status: HomePendingStatus(
      label: statusLabel,
      kind: item.reaberturaPendente
          ? HomePendingStatusKind.neutral
          : HomePendingStatusKind.success,
    ),
    routePath: AppRoute.chamadoDetalhe.chamadoMoradorFor(item.idChamado),
  );
}

int contarChamadosPendenciasEfetivas(Iterable<ChamadoResumo> lista) =>
    lista.where(chamadoEhPendenciaEfetiva).length;