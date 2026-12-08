import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../data/conta_repository.dart';
import '../data/notificacao_encomenda_delegados_models.dart';
import 'notification_encomenda_delegados_logic.dart';

class NotificationEncomendaDelegadosTab extends ConsumerStatefulWidget {
  const NotificationEncomendaDelegadosTab({super.key});

  @override
  ConsumerState<NotificationEncomendaDelegadosTab> createState() =>
      _NotificationEncomendaDelegadosTabState();
}

class _NotificationEncomendaDelegadosTabState
    extends ConsumerState<NotificationEncomendaDelegadosTab> {
  var _carregandoVinculos = true;
  var _carregandoDelegados = false;
  var _carregandoMoradores = false;
  var _carregamentoInicialConcluido = false;
  var _salvando = false;
  var _alterado = false;
  String? _erroVinculos;
  String? _erroDelegados;
  String? _erroMoradores;
  String? _erroSalvar;
  int? _idVinculo;
  int _seqMoradoresUnidade = 0;
  List<({int idUnidade, String descricao, int idVinculo})> _vinculos = [];
  List<NotificacaoEncomendaDelegadoItem> _selecionados = [];
  List<int> _snapshot = [];
  List<NotificacaoEncomendaDelegadoCandidato> _moradoresUnidade = [];

  bool get _comboMoradorBloqueado =>
      _carregandoVinculos ||
      _idVinculo == null ||
      _carregandoDelegados ||
      !_carregamentoInicialConcluido;

  List<NotificacaoEncomendaDelegadoCandidato> get _opcoesMorador =>
      candidatosDisponiveis(_moradoresUnidade, _selecionados);

  @override
  void initState() {
    super.initState();
    _carregarVinculos();
  }

  void _atualizarCarregamentoInicialConcluido() {
    _carregamentoInicialConcluido =
        !_carregandoVinculos && !_carregandoDelegados && !_carregandoMoradores;
  }

  Future<void> _carregarVinculos() async {
    setState(() {
      _carregandoVinculos = true;
      _erroVinculos = null;
      _carregamentoInicialConcluido = false;
    });
    try {
      final dio = ref.read(dioProvider);
      final resp = await dio.get<List<dynamic>>(ApiPaths.authMinhasUnidades);
      final unidades = (resp.data ?? [])
          .whereType<Map<String, dynamic>>()
          .where((u) => u['idVinculo'] != null)
          .map(
            (u) => (
              idUnidade: (u['idUnidade'] as num).toInt(),
              descricao: u['descricao'] as String? ?? 'Unidade',
              idVinculo: (u['idVinculo'] as num).toInt(),
            ),
          )
          .toList();
      if (!mounted) return;
      setState(() {
        _vinculos = unidades;
        _carregandoVinculos = false;
        _idVinculo = unidades.isNotEmpty ? unidades.first.idVinculo : null;
      });
      if (_idVinculo != null) {
        await _recarregarDelegados();
      } else {
        if (!mounted) return;
        setState(() {
          _moradoresUnidade = [];
          _selecionados = [];
          _snapshot = [];
          _alterado = false;
          _atualizarCarregamentoInicialConcluido();
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _carregandoVinculos = false;
        _erroVinculos = 'Não foi possível carregar suas unidades.';
        _carregamentoInicialConcluido = false;
      });
    }
  }

  Future<void> _recarregarDelegados() async {
    final idVinculo = _idVinculo;
    if (idVinculo == null) {
      setState(() {
        _carregamentoInicialConcluido = true;
      });
      return;
    }

    setState(() {
      _carregandoDelegados = true;
      _erroDelegados = null;
      _carregamentoInicialConcluido = false;
      _selecionados = [];
      _snapshot = [];
      _alterado = false;
    });

    await Future.wait([
      _carregarDelegados(idVinculo),
      _carregarMoradoresUnidade(),
    ]);

    if (!mounted) return;
    setState(_atualizarCarregamentoInicialConcluido);
  }

  Future<void> _carregarDelegados(int idVinculo) async {
    try {
      final lista =
          await ref.read(contaRepositoryProvider).listarDelegadosEncomenda(idVinculo);
      if (!mounted) return;
      setState(() {
        _selecionados = lista;
        _snapshot = lista.map((e) => e.idPessoa).toList();
        _alterado = false;
        _carregandoDelegados = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _carregandoDelegados = false;
        _erroDelegados = 'Não foi possível carregar os destinatários.';
      });
    }
  }

  Future<void> _carregarMoradoresUnidade() async {
    final idVinculo = _idVinculo;
    if (idVinculo == null) {
      setState(() {
        _carregandoMoradores = false;
        _moradoresUnidade = [];
      });
      return;
    }

    final seq = ++_seqMoradoresUnidade;
    setState(() {
      _carregandoMoradores = true;
      _erroMoradores = null;
      _moradoresUnidade = [];
    });

    try {
      final lista = await ref
          .read(contaRepositoryProvider)
          .buscarCandidatosDelegadosEncomenda(idVinculo, '');
      if (!mounted || seq != _seqMoradoresUnidade) return;
      setState(() {
        _moradoresUnidade = lista;
        _carregandoMoradores = false;
      });
    } catch (_) {
      if (!mounted || seq != _seqMoradoresUnidade) return;
      setState(() {
        _carregandoMoradores = false;
        _erroMoradores = 'Não foi possível carregar os moradores da unidade.';
        _moradoresUnidade = [];
      });
    }
  }

  void _aoSelecionarMorador(int? idPessoa) {
    if (idPessoa == null) return;
    final candidato =
        _moradoresUnidade.where((m) => m.idPessoa == idPessoa).firstOrNull;
    if (candidato == null) return;
    _adicionar(candidato);
  }

  void _adicionar(NotificacaoEncomendaDelegadoCandidato c) {
    if (_selecionados.any((s) => s.idPessoa == c.idPessoa)) return;
    setState(() {
      _selecionados = [
        ..._selecionados,
        NotificacaoEncomendaDelegadoItem(
          idPessoa: c.idPessoa,
          nome: c.nome,
          unidadeExibicao: c.unidadeExibicao,
          ativoNaUnidade: true,
        ),
      ];
      _marcarAlterado();
    });
  }

  void _remover(NotificacaoEncomendaDelegadoItem item) {
    if (!_carregamentoInicialConcluido || _carregandoDelegados || _salvando) {
      return;
    }
    setState(() {
      _selecionados =
          _selecionados.where((s) => s.idPessoa != item.idPessoa).toList();
      _moradoresUnidade = garantirMoradorNaLista(_moradoresUnidade, item);
      _marcarAlterado();
    });
  }

  void _marcarAlterado() {
    final atual = [..._selecionados.map((e) => e.idPessoa)]..sort();
    final base = [..._snapshot]..sort();
    _alterado = atual.length != base.length || !_listsIguais(atual, base);
  }

  bool _listsIguais(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  Future<void> _salvar() async {
    final idVinculo = _idVinculo;
    if (idVinculo == null || !_alterado || !_carregamentoInicialConcluido) {
      return;
    }
    setState(() {
      _salvando = true;
      _erroSalvar = null;
    });
    try {
      await ref.read(contaRepositoryProvider).salvarDelegadosEncomenda(
            idVinculo,
            _selecionados.map((e) => e.idPessoa).toList(),
          );
      if (!mounted) return;
      setState(() {
        _salvando = false;
        _alterado = false;
        _snapshot = _selecionados.map((e) => e.idPessoa).toList();
      });
      await _recarregarDelegados();
    } on DioException catch (e) {
      if (!mounted) return;
      final data = e.response?.data;
      setState(() {
        _salvando = false;
        _erroSalvar = data is String && data.isNotEmpty
            ? data
            : 'Não foi possível salvar os destinatários.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _salvando = false;
        _erroSalvar = 'Não foi possível salvar os destinatários.';
      });
    }
  }

  String _hintComboMorador() {
    if (_comboMoradorBloqueado) {
      if (_carregandoDelegados || _carregandoMoradores) {
        return ComboDependenteRotulos.carregando;
      }
      return ComboDependenteRotulos.listaNaoCarregada;
    }
    if (_carregandoMoradores) {
      return ComboDependenteRotulos.carregando;
    }
    if (_opcoesMorador.isEmpty) {
      return 'Nenhum outro morador disponível nesta unidade.';
    }
    return ComboDependenteRotulos.selecione;
  }

  @override
  Widget build(BuildContext context) {
    if (_carregandoVinculos) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    if (_erroVinculos != null) {
      return _ErroComRetry(
        mensagem: _erroVinculos!,
        onRetry: _carregarVinculos,
      );
    }

    if (_idVinculo == null) {
      return Text(
        'Nenhum vínculo de morador ativo encontrado.',
        style: TextStyle(color: HomeSurface.secondaryText(context)),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Destinatários de encomendas',
          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w700,
                color: HomeSurface.primaryText(context),
              ),
        ),
        const SizedBox(height: AppSpacing.xs),
        Text(
          'Escolha os moradores que também receberão avisos das encomendas destinadas a você.',
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: HomeSurface.secondaryText(context),
              ),
        ),
        if (_vinculos.length > 1) ...[
          const SizedBox(height: AppSpacing.sm),
          DropdownButtonFormField<int>(
            initialValue: _idVinculo,
            decoration: const InputDecoration(labelText: 'Unidade'),
            items: _vinculos
                .map(
                  (v) => DropdownMenuItem(
                    value: v.idVinculo,
                    child: Text(v.descricao),
                  ),
                )
                .toList(),
            onChanged: _salvando
                ? null
                : (v) async {
                    if (v == null || v == _idVinculo) return;
                    setState(() {
                      _idVinculo = v;
                    });
                    await _recarregarDelegados();
                  },
          ),
        ],
        const SizedBox(height: AppSpacing.sm),
        DropdownButtonFormField<int>(
          key: ValueKey(
            'morador-${_opcoesMorador.length}-$_carregandoMoradores-$_carregamentoInicialConcluido',
          ),
          decoration: InputDecoration(
            labelText: 'Adicionar morador',
            suffixIcon: (_carregandoMoradores ||
                    (_carregandoDelegados && !_carregamentoInicialConcluido))
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : null,
          ),
          isExpanded: true,
          initialValue: null,
          hint: Text(
            _hintComboMorador(),
            style: TextStyle(color: HomeSurface.secondaryText(context)),
            overflow: TextOverflow.ellipsis,
          ),
          items: _comboMoradorBloqueado || _carregandoMoradores
              ? null
              : _opcoesMorador
                  .map(
                    (c) => DropdownMenuItem<int>(
                      value: c.idPessoa,
                      child: Text(
                        '${c.nome} · ${c.unidadeExibicao}',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
          onChanged: (_comboMoradorBloqueado ||
                  _carregandoMoradores ||
                  _salvando ||
                  _erroMoradores != null)
              ? null
              : _aoSelecionarMorador,
        ),
        if (_erroMoradores != null && !_carregandoMoradores) ...[
          const SizedBox(height: AppSpacing.xs),
          _ErroComRetry(
            mensagem: _erroMoradores!,
            onRetry: _carregarMoradoresUnidade,
            compacto: true,
          ),
        ],
        const SizedBox(height: AppSpacing.sm),
        _ListaSelecionados(
          carregando: _carregandoDelegados,
          erro: _erroDelegados,
          onRetry: _recarregarDelegados,
          selecionados: _selecionados,
          salvando: _salvando,
          podeEditar: _carregamentoInicialConcluido && !_carregandoDelegados,
          onRemover: _remover,
        ),
        if (!_carregandoDelegados &&
            _erroDelegados == null &&
            _selecionados.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: AppSpacing.xs),
            child: Text(
              '${_selecionados.length} morador(es) selecionado(s)',
              style: Theme.of(context).textTheme.labelMedium,
            ),
          ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Os avisos seguem as preferências de notificação de cada morador.',
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: HomeSurface.secondaryText(context),
              ),
        ),
        if (_erroSalvar != null) ...[
          const SizedBox(height: AppSpacing.xs),
          Text(_erroSalvar!, style: const TextStyle(color: Colors.red)),
        ],
        const SizedBox(height: AppSpacing.md),
        FilledButton(
          onPressed: _salvando || !_alterado || !_carregamentoInicialConcluido
              ? null
              : _salvar,
          child: Text(_salvando ? 'Salvando…' : 'Salvar preferências'),
        ),
      ],
    );
  }
}

class _ListaSelecionados extends StatelessWidget {
  const _ListaSelecionados({
    required this.carregando,
    required this.erro,
    required this.onRetry,
    required this.selecionados,
    required this.salvando,
    required this.podeEditar,
    required this.onRemover,
  });

  final bool carregando;
  final String? erro;
  final VoidCallback onRetry;
  final List<NotificacaoEncomendaDelegadoItem> selecionados;
  final bool salvando;
  final bool podeEditar;
  final void Function(NotificacaoEncomendaDelegadoItem item) onRemover;

  @override
  Widget build(BuildContext context) {
    if (carregando) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: AppSpacing.md),
        child: Center(
          child: SizedBox(
            width: 24,
            height: 24,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
        ),
      );
    }

    if (erro != null) {
      return _ErroComRetry(mensagem: erro!, onRetry: onRetry, compacto: true);
    }

    if (selecionados.isEmpty) {
      return const SizedBox.shrink();
    }

    return ConstrainedBox(
      constraints: const BoxConstraints(maxHeight: 220),
      child: ListView.separated(
        shrinkWrap: true,
        itemCount: selecionados.length,
        separatorBuilder: (context, index) =>
            const SizedBox(height: AppSpacing.xs),
        itemBuilder: (context, index) {
          final item = selecionados[index];
          return _DelegadoSelecionadoTile(
            item: item,
            onRemover: podeEditar && !salvando ? () => onRemover(item) : null,
          );
        },
      ),
    );
  }
}

class _DelegadoSelecionadoTile extends StatelessWidget {
  const _DelegadoSelecionadoTile({
    required this.item,
    required this.onRemover,
  });

  final NotificacaoEncomendaDelegadoItem item;
  final VoidCallback? onRemover;

  @override
  Widget build(BuildContext context) {
    final borderColor =
        item.ativoNaUnidade ? Colors.black12 : Colors.amber;
    final tileColor = item.ativoNaUnidade
        ? null
        : Colors.amber.withValues(alpha: 0.12);

    return Material(
      color: tileColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(color: borderColor),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 4, 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.nome,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: HomeSurface.primaryText(context),
                          height: 1.25,
                        ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (item.unidadeExibicao.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      item.unidadeExibicao,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: HomeSurface.secondaryText(context),
                            height: 1.3,
                          ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                  if (!item.ativoNaUnidade) ...[
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'Não está mais ativo nesta unidade — remova da lista.',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: Colors.amber.shade900,
                            height: 1.3,
                          ),
                    ),
                  ],
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.close),
              tooltip: 'Remover ${item.nome}',
              onPressed: onRemover,
            ),
          ],
        ),
      ),
    );
  }
}

class _ErroComRetry extends StatelessWidget {
  const _ErroComRetry({
    required this.mensagem,
    required this.onRetry,
    this.compacto = false,
  });

  final String mensagem;
  final VoidCallback onRetry;
  final bool compacto;

  @override
  Widget build(BuildContext context) {
    final texto = Text(
      mensagem,
      style: const TextStyle(color: Colors.red),
    );
    if (compacto) {
      return Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: AppSpacing.xs,
        runSpacing: AppSpacing.xxs,
        children: [
          texto,
          TextButton(onPressed: onRetry, child: const Text('Tentar novamente')),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        texto,
        TextButton(onPressed: onRetry, child: const Text('Tentar novamente')),
      ],
    );
  }
}