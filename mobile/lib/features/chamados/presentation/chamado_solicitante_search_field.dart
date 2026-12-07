import 'package:flutter/material.dart';

import '../../../shared/widgets/hybrid_remote_search_field.dart';
import '../data/chamado_models.dart';
import '../data/chamado_repository.dart';

/// Adaptador de domínio sobre [HybridRemoteSearchField] para solicitante de chamado.
class ChamadoSolicitanteSearchField extends StatelessWidget {
  const ChamadoSolicitanteSearchField({
    super.key,
    required this.enabled,
    required this.repository,
    this.value,
    this.onSelected,
  });

  final bool enabled;
  final ChamadoRepository repository;
  final int? value;
  final ValueChanged<ChamadoVinculoOpcao?>? onSelected;

  static String _labelPrincipal(ChamadoVinculoOpcao o) {
    final rotulo = o.rotulo ?? '';
    final i = rotulo.indexOf('\n');
    return i >= 0 ? rotulo.substring(0, i) : rotulo;
  }

  static String? _labelSecundario(ChamadoVinculoOpcao o) {
    final rotulo = o.rotulo ?? '';
    final i = rotulo.indexOf('\n');
    if (i < 0) return null;
    final s = rotulo.substring(i + 1).trim();
    return s.isEmpty ? null : s;
  }

  @override
  Widget build(BuildContext context) {
    return HybridRemoteSearchField<ChamadoVinculoOpcao>(
      enabled: enabled,
      value: value == null
          ? null
          : ChamadoVinculoOpcao(idVinculo: value!, idPessoa: 0),
      labelText: 'Solicitante',
      hintText: 'Pesquise por nome (mín. 3 caracteres)',
      emptyMessage: 'Nenhum solicitante encontrado para esta pesquisa.',
      itemLabel: _labelPrincipal,
      itemSubtitle: _labelSecundario,
      onSearch: (termo) async {
        final page = await repository.buscarVinculosAutor(termo);
        return HybridRemoteSearchPage(
          items: page.items,
          totalCount: page.totalCount,
        );
      },
      onSelected: onSelected,
    );
  }
}
