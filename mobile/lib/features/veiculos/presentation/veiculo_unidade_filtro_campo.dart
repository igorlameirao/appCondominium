import 'package:flutter/material.dart';

import '../../../app/theme/app_spacing.dart';
import '../../lookup/data/cadastro_lookup_models.dart';

/// Combo de unidade com pesquisa local por bloco ou número. Mantém a opção Todas.
class VeiculoUnidadeFiltroCampo extends StatelessWidget {
  const VeiculoUnidadeFiltroCampo({
    super.key,
    required this.unidades,
    required this.idUnidade,
    required this.onChanged,
  });

  final List<UnidadeLookupItem> unidades;
  final int? idUnidade;
  final ValueChanged<int?> onChanged;

  String get _rotuloSelecionado {
    if (idUnidade == null) return 'Todas';
    for (final u in unidades) {
      if (u.idUnidade == idUnidade) return u.rotulo;
    }
    return 'Todas';
  }

  Future<void> _abrir(BuildContext context) async {
    final escolhido = await showModalBottomSheet<_UnidadeEscolha>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => _UnidadePesquisaSheet(
        unidades: unidades,
        idUnidade: idUnidade,
      ),
    );
    if (escolhido == null) return;
    onChanged(escolhido.idUnidade);
  }

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => _abrir(context),
      child: InputDecorator(
        decoration: const InputDecoration(
          labelText: 'Unidade',
          border: OutlineInputBorder(),
          isDense: true,
          suffixIcon: Icon(Icons.search_rounded),
        ),
        child: Text(_rotuloSelecionado),
      ),
    );
  }
}

class _UnidadeEscolha {
  const _UnidadeEscolha(this.idUnidade);
  final int? idUnidade;
}

class _UnidadePesquisaSheet extends StatefulWidget {
  const _UnidadePesquisaSheet({
    required this.unidades,
    required this.idUnidade,
  });

  final List<UnidadeLookupItem> unidades;
  final int? idUnidade;

  @override
  State<_UnidadePesquisaSheet> createState() => _UnidadePesquisaSheetState();
}

class _UnidadePesquisaSheetState extends State<_UnidadePesquisaSheet> {
  final _busca = TextEditingController();

  @override
  void dispose() {
    _busca.dispose();
    super.dispose();
  }

  bool _corresponde(UnidadeLookupItem u, String termo) {
    if (termo.isEmpty) return true;
    final q = termo.toLowerCase();
    if (u.rotulo.toLowerCase().contains(q)) return true;
    if (u.descricaoExibicao != null &&
        u.descricaoExibicao!.toLowerCase().contains(q)) {
      return true;
    }
    if (u.numero != null && u.numero.toString().contains(q)) return true;
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final termo = _busca.text.trim();
    final filtradas =
        widget.unidades.where((u) => _corresponde(u, termo)).toList();
    final altura = MediaQuery.sizeOf(context).height * 0.7;

    return SafeArea(
      child: SizedBox(
        height: altura,
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            AppSpacing.md,
            0,
            AppSpacing.md,
            MediaQuery.viewInsetsOf(context).bottom + AppSpacing.md,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Unidade',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: AppSpacing.sm),
              TextField(
                controller: _busca,
                autofocus: true,
                decoration: const InputDecoration(
                  hintText: 'Pesquisar bloco ou número',
                  border: OutlineInputBorder(),
                  isDense: true,
                  prefixIcon: Icon(Icons.search_rounded),
                ),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: AppSpacing.sm),
              Expanded(
                child: ListView(
                  children: [
                    ListTile(
                      title: const Text('Todas'),
                      selected: widget.idUnidade == null,
                      onTap: () => Navigator.pop(
                        context,
                        const _UnidadeEscolha(null),
                      ),
                    ),
                    ...filtradas.map(
                      (u) => ListTile(
                        title: Text(u.rotulo),
                        selected: widget.idUnidade == u.idUnidade,
                        onTap: () => Navigator.pop(
                          context,
                          _UnidadeEscolha(u.idUnidade),
                        ),
                      ),
                    ),
                    if (filtradas.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(AppSpacing.md),
                        child: Text('Nenhuma unidade encontrada.'),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
