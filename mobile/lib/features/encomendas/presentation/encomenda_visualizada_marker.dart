import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../notifications/application/encomenda_notificacao_providers.dart';
import '../application/encomenda_morador_providers.dart';
import '../data/encomenda_models.dart';

/// Marca encomenda como visualizada após carregar o detalhe com sucesso.
class EncomendaVisualizadaMarker extends ConsumerStatefulWidget {
  const EncomendaVisualizadaMarker({
    required this.idGuardaEncomenda,
    required this.ativo,
    required this.child,
    super.key,
  });

  final int idGuardaEncomenda;
  final bool ativo;
  final Widget child;

  @override
  ConsumerState<EncomendaVisualizadaMarker> createState() =>
      _EncomendaVisualizadaMarkerState();
}

class _EncomendaVisualizadaMarkerState
    extends ConsumerState<EncomendaVisualizadaMarker> {
  void _aoDetalheCarregado(GuardaEncomendaDetalhe detalhe) {
    if (!SituacaoEncomendaCodigos.ehPendente(detalhe.situacao)) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref
          .read(encomendaNotificacoesVisualizadasProvider.notifier)
          .marcarVisualizada(widget.idGuardaEncomenda);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (widget.ativo) {
      final provider = encomendaDetalheProvider(widget.idGuardaEncomenda);
      ref.listen(provider, (prev, next) {
        next.whenData(_aoDetalheCarregado);
      });
      final async = ref.watch(provider);
      async.whenData(_aoDetalheCarregado);
    }
    return widget.child;
  }
}