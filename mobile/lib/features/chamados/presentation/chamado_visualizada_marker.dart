import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../notifications/application/chamado_notificacao_providers.dart';
import '../application/chamado_morador_providers.dart';
import '../data/chamado_models.dart';

/// Marca a última movimentação do chamado como vista (badge do sino).
class ChamadoVisualizadaMarker extends ConsumerStatefulWidget {
  const ChamadoVisualizadaMarker({
    required this.idChamado,
    required this.child,
    super.key,
  });

  final int idChamado;
  final Widget child;

  @override
  ConsumerState<ChamadoVisualizadaMarker> createState() =>
      _ChamadoVisualizadaMarkerState();
}

class _ChamadoVisualizadaMarkerState
    extends ConsumerState<ChamadoVisualizadaMarker> {
  void _aoDetalheCarregado(ChamadoDetalhe detalhe) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref
          .read(chamadoNotificacoesVistasProvider.notifier)
          .marcarVisto(detalhe);
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = chamadoDetalheMoradorProvider(widget.idChamado);
    ref.listen(provider, (prev, next) {
      next.whenData(_aoDetalheCarregado);
    });
    ref.watch(provider).whenData(_aoDetalheCarregado);
    return widget.child;
  }
}