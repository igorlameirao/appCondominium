import 'dart:async';

import 'package:flutter/material.dart';

import '../../app/theme/app_spacing.dart';
import '../../features/home/presentation/theme/home_surface.dart';
import '../search/hybrid_remote_search.dart';

class HybridRemoteSearchPage<T> {
  const HybridRemoteSearchPage({
    required this.items,
    required this.totalCount,
  });

  final List<T> items;
  final int totalCount;
}

/// Campo único pesquisável com pesquisa híbrida remota + local.
class HybridRemoteSearchField<T> extends StatefulWidget {
  const HybridRemoteSearchField({
    super.key,
    required this.enabled,
    required this.onSearch,
    required this.itemLabel,
    this.itemSubtitle,
    this.minSearchLength = 3,
    this.debounceMs = 350,
    this.labelText = 'Pesquisar',
    this.hintText,
    this.emptyMessage = 'Nenhum registro encontrado para esta pesquisa.',
    this.value,
    this.onSelected,
    this.contextKey,
  });

  final bool enabled;
  final int minSearchLength;
  final int debounceMs;
  final String labelText;
  final String? hintText;
  final String emptyMessage;
  final T? value;
  final Object? contextKey;
  final Future<HybridRemoteSearchPage<T>> Function(String termo) onSearch;
  final String Function(T item) itemLabel;
  final String? Function(T item)? itemSubtitle;
  final ValueChanged<T?>? onSelected;

  @override
  State<HybridRemoteSearchField<T>> createState() =>
      _HybridRemoteSearchFieldState<T>();
}

class _HybridRemoteSearchFieldState<T> extends State<HybridRemoteSearchField<T>> {
  final _controller = TextEditingController();
  final _focusNode = FocusNode();
  final _session = HybridRemoteSearchSession<T>();
  Timer? _debounce;
  bool _buscando = false;
  List<T> _visiveis = const [];
  T? _selecionado;

  @override
  void initState() {
    super.initState();
    _session.setContext(widget.contextKey);
    _controller.addListener(_aoDigitar);
    _focusNode.addListener(() => setState(() {}));
  }

  @override
  void didUpdateWidget(covariant HybridRemoteSearchField<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.contextKey != oldWidget.contextKey) {
      _session.setContext(widget.contextKey);
      _visiveis = const [];
    }
    if (widget.value == null && oldWidget.value != null) {
      _selecionado = null;
      _controller.clear();
      _visiveis = const [];
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _aoDigitar() {
    final termo = _controller.text.trim();
    if (_selecionado != null && termo != widget.itemLabel(_selecionado as T)) {
      _selecionado = null;
      widget.onSelected?.call(null);
    }
    _debounce?.cancel();
    final decision = _session.decide(termo, widget.minSearchLength);
    if (decision == HybridRemoteSearchDecision.clear) {
      _session.cancelPendingRemote();
      setState(() {
        _buscando = false;
        _visiveis = const [];
      });
      return;
    }
    if (decision == HybridRemoteSearchDecision.local) {
      _session.cancelPendingRemote();
      setState(() {
        _buscando = false;
        _visiveis = _session.filterLoaded(termo, widget.itemLabel);
      });
      return;
    }
    setState(() => _buscando = true);
    _debounce = Timer(
      Duration(milliseconds: widget.debounceMs),
      () => _buscarRemoto(termo),
    );
  }

  Future<void> _buscarRemoto(String termoAgendado) async {
    if (termoAgendado.trim() != _controller.text.trim()) {
      // Termo mudou antes do debounce efetivar; nova digitação reagenda.
      return;
    }
    final atual = _controller.text.trim();
    if (_session.decide(atual, widget.minSearchLength) !=
        HybridRemoteSearchDecision.remote) {
      if (!mounted) return;
      setState(() {
        _buscando = false;
        _visiveis = _session.filterLoaded(atual, widget.itemLabel);
      });
      return;
    }
    final seq = _session.beginRemote(atual);
    try {
      final page = await widget.onSearch(atual);
      if (!mounted) return;
      if (!_session.acceptRemote(seq, atual, page.items, page.totalCount)) {
        return;
      }
      setState(() {
        _visiveis = _session.filterLoaded(_controller.text.trim(), widget.itemLabel);
      });
    } catch (_) {
      if (!mounted || seq != _session.remoteSeq) return;
      setState(() => _visiveis = const []);
    } finally {
      if (mounted && seq == _session.remoteSeq) {
        setState(() => _buscando = false);
      }
    }
  }

  void _selecionar(T item) {
    _selecionado = item;
    _controller.text = widget.itemLabel(item);
    _visiveis = const [];
    _focusNode.unfocus();
    widget.onSelected?.call(item);
    setState(() {});
  }

  bool get _mostrarLista =>
      widget.enabled &&
      _focusNode.hasFocus &&
      !_buscando &&
      _controller.text.trim().length >= widget.minSearchLength &&
      _visiveis.isNotEmpty;

  bool get _mostrarVazio =>
      widget.enabled &&
      _focusNode.hasFocus &&
      !_buscando &&
      _controller.text.trim().length >= widget.minSearchLength &&
      _visiveis.isEmpty;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _controller,
          focusNode: _focusNode,
          enabled: widget.enabled,
          decoration: InputDecoration(
            labelText: widget.labelText,
            hintText: widget.hintText ??
                'Pesquise (mín. ${widget.minSearchLength} caracteres)',
            suffixIcon: _buscando
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : null,
          ),
        ),
        if (_mostrarVazio)
          Padding(
            padding: const EdgeInsets.only(top: AppSpacing.xs),
            child: Text(
              widget.emptyMessage,
              style: TextStyle(
                color: HomeSurface.secondaryText(context),
                fontSize: 12,
              ),
            ),
          ),
        if (_mostrarLista) ...[
          const SizedBox(height: AppSpacing.xs),
          Material(
            elevation: 2,
            borderRadius: BorderRadius.circular(8),
            color: Theme.of(context).colorScheme.surface,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 240),
              child: ListView.separated(
                shrinkWrap: true,
                padding: EdgeInsets.zero,
                itemCount: _visiveis.length,
                separatorBuilder: (context, index) => const Divider(height: 1),
                itemBuilder: (context, index) {
                  final item = _visiveis[index];
                  final sub = widget.itemSubtitle?.call(item);
                  return ListTile(
                    dense: true,
                    title: Text(widget.itemLabel(item)),
                    subtitle: sub != null && sub.isNotEmpty ? Text(sub) : null,
                    onTap: () => _selecionar(item),
                  );
                },
              ),
            ),
          ),
        ],
      ],
    );
  }
}
