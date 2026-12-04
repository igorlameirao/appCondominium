import 'package:flutter/material.dart';

import '../../../app/router.dart';
import '../../home/domain/models/home_models.dart';
import '../data/encomenda_models.dart';

HomePendingItem encomendaParaPendenciaHome(GuardaEncomendaResumo item) {
  final titulo = item.codigoEncomenda ?? 'Encomenda disponível';
  final subtitulo = item.dataHoraEntrada != null
      ? 'Recebida em: ${_formatarDataCurta(item.dataHoraEntrada!)}'
      : 'Aguardando retirada na portaria';

  return HomePendingItem(
    id: 'encomenda-${item.idGuardaEncomenda}',
    title: titulo,
    subtitle: subtitulo,
    icon: Icons.inventory_2_outlined,
    status: const HomePendingStatus(
      label: 'Retirar',
      kind: HomePendingStatusKind.success,
    ),
    routePath:
        AppRoute.encomendasLista.listaComExpansaoFor(item.idGuardaEncomenda),
  );
}

String _formatarDataCurta(DateTime dt) {
  final local = dt.toLocal();
  return '${local.day.toString().padLeft(2, '0')}/'
      '${local.month.toString().padLeft(2, '0')}/'
      '${local.year}';
}