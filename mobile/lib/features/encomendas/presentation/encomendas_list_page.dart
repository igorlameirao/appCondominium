import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../../notifications/application/encomenda_notificacao_providers.dart';
import '../application/encomenda_morador_providers.dart';
import '../application/encomenda_morador_retiradas_notifier.dart';
import '../application/encomenda_pendentes_util.dart';
import 'encomenda_visualizada_marker.dart';
import '../data/encomenda_models.dart';
import 'encomenda_autorizacao_ui.dart';
import 'encomenda_morador_lista_ui.dart';
import 'encomenda_morador_page_shell.dart';

class EncomendasListPage extends ConsumerStatefulWidget {
  const EncomendasListPage({this.expandIdGuardaEncomenda, super.key});

  final int? expandIdGuardaEncomenda;

  static const _descricao =
      'Acompanhe suas encomendas recebidas na portaria e gerencie as autorizações de retirada.';

  @override
  ConsumerState<EncomendasListPage> createState() => _EncomendasListPageState();
}

class _EncomendasListPageState extends ConsumerState<EncomendasListPage> {
  int? _expandidoId;
  final Map<int, GlobalKey> _cardKeys = {};
  final ScrollController _scrollController = ScrollController();
  int? _destaqueId;
  GuardaEncomendaResumo? _itemInjetado;
  int? _aberturaDiretaPendente;
  bool _aberturaEmCurso = false;
  AbaEncomendasMorador _aba = AbaEncomendasMorador.pendentes;

  @override
  void initState() {
    super.initState();
    _solicitarAberturaDireta(widget.expandIdGuardaEncomenda);
  }

  @override
  void didUpdateWidget(EncomendasListPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.expandIdGuardaEncomenda != oldWidget.expandIdGuardaEncomenda) {
      _solicitarAberturaDireta(widget.expandIdGuardaEncomenda);
    }
  }

  void _solicitarAberturaDireta(int? id) {
    if (id == null || id <= 0) return;
    _aberturaDiretaPendente = id;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _resolverAberturaDireta(id);
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  GlobalKey _keyPara(int id) =>
      _cardKeys.putIfAbsent(id, GlobalKey.new);

  void _alternarExpandido(int id) {
    setState(() {
      _expandidoId = _expandidoId == id ? null : id;
    });
  }

  List<GuardaEncomendaResumo> _listaParaExibir(List<GuardaEncomendaResumo> base) {
    final inj = _itemInjetado;
    if (inj == null || inj.situacao != SituacaoEncomendaCodigos.pendente) {
      return base;
    }
    if (base.any((e) => e.idGuardaEncomenda == inj.idGuardaEncomenda)) {
      return base;
    }
    return [...base, inj]..sort(compararEncomendasPorEntradaDesc);
  }

  GuardaEncomendaResumo? _buscarNaLista(List<GuardaEncomendaResumo> lista, int id) {
    for (final item in lista) {
      if (item.idGuardaEncomenda == id) return item;
    }
    return null;
  }

  Future<void> _resolverAberturaDireta(int id) async {
    if (_aberturaDiretaPendente != id) return;
    if (_aberturaEmCurso) return;
    _aberturaEmCurso = true;
    try {
      final pendentes =
          ref.read(encomendasMoradorPendentesProvider).valueOrNull ?? const [];
      var item = _buscarNaLista(pendentes, id);

      final retiradasState = ref.read(encomendasMoradorRetiradasProvider);
      if (item == null && retiradasState.iniciado) {
        final pagina = retiradasState.listagem.valueOrNull;
        if (pagina != null) {
          item = _buscarNaLista(pagina.itens, id);
        }
      }

      if (item == null) {
        try {
          final detalhe = await ref.read(encomendaDetalheProvider(id).future);
          item = GuardaEncomendaResumo.fromDetalhe(detalhe);
          final pendente = item.situacao == SituacaoEncomendaCodigos.pendente;
          if (!mounted) return;
          if (pendente) {
            await ref
                .read(encomendaNotificacoesVisualizadasProvider.notifier)
                .marcarVisualizada(id);
            setState(() {
              _aba = AbaEncomendasMorador.pendentes;
              if (_buscarNaLista(pendentes, id) == null) {
                _itemInjetado = item;
              }
            });
          } else {
            setState(() => _aba = AbaEncomendasMorador.retiradas);
            final dataRetirada = item.dataHoraRetirada ??
                item.dataHoraEntrada ??
                DateTime.now();
            await ref
                .read(encomendasMoradorRetiradasProvider.notifier)
                .abrirPeriodoParaRetirada(dataRetirada);
            final pagina =
                ref.read(encomendasMoradorRetiradasProvider).listagem.valueOrNull;
            if (mounted &&
                (pagina == null ||
                    _buscarNaLista(pagina.itens, id) == null)) {
              setState(() => _itemInjetado = item);
            }
          }
        } catch (e) {
          if (!mounted) return;
          final msg = e is AppFailure
              ? e.message
              : 'Não foi possível localizar esta encomenda.';
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
          if (_aberturaDiretaPendente == id) _aberturaDiretaPendente = null;
          return;
        }
      } else {
        if (!mounted) return;
        final pendente = item.situacao == SituacaoEncomendaCodigos.pendente;
        setState(() {
          _aba = pendente
              ? AbaEncomendasMorador.pendentes
              : AbaEncomendasMorador.retiradas;
        });
        if (!pendente) {
          await ref
              .read(encomendasMoradorRetiradasProvider.notifier)
              .carregarInicial();
        }
      }

      if (!mounted) return;
      if (_aberturaDiretaPendente != id) return;
      setState(() {
        _expandidoId = id;
        _destaqueId = id;
        _aberturaDiretaPendente = null;
      });

      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _rolarParaCard(id);
        Future<void>.delayed(const Duration(milliseconds: 1500), () {
          if (mounted) setState(() => _destaqueId = null);
        });
      });
    } finally {
      _aberturaEmCurso = false;
      final pendente = _aberturaDiretaPendente;
      if (pendente != null && pendente != id && mounted) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _resolverAberturaDireta(pendente);
        });
      }
    }
  }

  void _selecionarAba(AbaEncomendasMorador aba) {
    if (_aba == aba) return;
    setState(() => _aba = aba);
    if (aba == AbaEncomendasMorador.retiradas) {
      ref.read(encomendasMoradorRetiradasProvider.notifier).carregarInicial();
    }
  }

  List<GuardaEncomendaResumo> _listaRetiradasExibir(
    MoradorEncomendaListaPaginada pagina,
  ) {
    final inj = _itemInjetado;
    if (inj == null || inj.situacao == SituacaoEncomendaCodigos.pendente) {
      return pagina.itens;
    }
    if (pagina.itens.any((e) => e.idGuardaEncomenda == inj.idGuardaEncomenda)) {
      return pagina.itens;
    }
    return [inj, ...pagina.itens];
  }

  void _rolarParaCard(int id) {
    final ctx = _keyPara(id).currentContext;
    if (ctx == null) return;
    Scrollable.ensureVisible(
      ctx,
      duration: const Duration(milliseconds: 450),
      curve: Curves.easeInOut,
      alignment: 0.25,
    );
  }

  @override
  Widget build(BuildContext context) {
    final pendentesAsync = ref.watch(encomendasMoradorPendentesProvider);
    final contagensAsync = ref.watch(encomendasMoradorContagensProvider);
    final retiradasState = _aba == AbaEncomendasMorador.retiradas
        ? ref.watch(encomendasMoradorRetiradasProvider)
        : ref.read(encomendasMoradorRetiradasProvider);
    final contagens = contagensAsync.maybeWhen(
      data: (c) => c,
      orElse: () => const MoradorEncomendaContagens(pendentes: 0, retiradas: 0),
    );

    ref.listen(encomendasMoradorPendentesProvider, (prev, next) {
      final id = _aberturaDiretaPendente;
      if (id == null) return;
      next.whenData((_) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _resolverAberturaDireta(id);
        });
      });
    });

    ref.listen(encomendasMoradorRetiradasProvider, (prev, next) {
      final id = _aberturaDiretaPendente;
      if (id == null || _aba != AbaEncomendasMorador.retiradas) return;
      if (next.listagem.hasValue) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _resolverAberturaDireta(id);
        });
      }
    });

    return EncomendaMoradorPageShell(
      title: 'Encomendas',
      leading: IconButton(
        icon: Icon(
          Icons.arrow_back_rounded,
          color: HomeSurface.primaryText(context),
        ),
        onPressed: () => context.pop(),
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final relax = HomeLayout.verticalRelaxation(constraints);
          final hPad = HomeLayout.pageHorizontalPadding;
          final sectionGap = AppSpacing.sm + relax * 0.4;
          final cardGap = AppSpacing.xs + relax * 0.15;

          return ListView(
            controller: _scrollController,
            padding: EdgeInsets.fromLTRB(
              hPad,
              AppSpacing.xs,
              hPad,
              AppSpacing.lg,
            ),
            children: [
              Text(
                EncomendasListPage._descricao,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.secondaryText(context),
                      height: 1.35,
                    ),
              ),
              SizedBox(height: sectionGap),
              const _BotaoAutorizacoes(),
              SizedBox(height: sectionGap),
              _ResumoEncomendas(
                async: contagensAsync.whenData((c) => c.paraResumoCard()),
                relax: relax,
              ),
              SizedBox(height: sectionGap),
              Text(
                'Suas encomendas',
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: HomeSurface.primaryText(context),
                      fontWeight: FontWeight.w800,
                    ),
              ),
              SizedBox(height: AppSpacing.sm),
              SeletorAbasEncomendas(
                aba: _aba,
                pendentes: contagens.pendentes,
                retiradas: contagens.retiradas,
                onSelecionar: _selecionarAba,
              ),
              SizedBox(height: sectionGap),
              if (_aba == AbaEncomendasMorador.pendentes)
                pendentesAsync.when(
                  loading: () => const Padding(
                    padding: EdgeInsets.symmetric(vertical: AppSpacing.xl),
                    child: Center(child: AppLoadingIndicator()),
                  ),
                  error: (err, _) => _ErroLista(
                    mensagem: err is AppFailure
                        ? err.message
                        : 'Não foi possível carregar suas encomendas.',
                  ),
                  data: (listaBruta) {
                    final lista = _listaParaExibir(listaBruta);
                    return _ListaCardsEncomendas(
                      itens: lista,
                      cardGap: cardGap,
                      expandidoId: _expandidoId,
                      destaqueId: _destaqueId,
                      keyPara: _keyPara,
                      onAlternar: _alternarExpandido,
                      vazio: 'Nenhuma encomenda aguardando retirada.',
                    );
                  },
                )
              else ...[
                FiltrosRetiradasMorador(
                  filtro: retiradasState.filtro,
                  totalFiltrado:
                      retiradasState.listagem.valueOrNull?.totalCount ?? 0,
                  onPreset: (preset) => ref
                      .read(encomendasMoradorRetiradasProvider.notifier)
                      .definirPreset(preset),
                  onPeriodoPersonalizado: (ini, fim) => ref
                      .read(encomendasMoradorRetiradasProvider.notifier)
                      .definirPeriodoPersonalizado(ini, fim),
                  onMaisFiltros: () => exibirMaisFiltrosRetiradas(
                    context,
                    transportadoraInicial: retiradasState.filtro.transportadora,
                    codigoInicial: retiradasState.filtro.codigoEncomenda,
                    onAplicar: (t, c) => ref
                        .read(encomendasMoradorRetiradasProvider.notifier)
                        .aplicarFiltrosAvancados(
                          transportadora: t,
                          codigoEncomenda: c,
                        ),
                  ),
                ),
                SizedBox(height: sectionGap),
                retiradasState.listagem.when(
                  loading: () => const Padding(
                    padding: EdgeInsets.symmetric(vertical: AppSpacing.lg),
                    child: Center(child: AppLoadingIndicator()),
                  ),
                  error: (err, _) => _ErroLista(
                    mensagem: err is AppFailure
                        ? err.message
                        : 'Não foi possível carregar encomendas retiradas.',
                  ),
                  data: (pagina) {
                    final lista = _listaRetiradasExibir(pagina);
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (lista.isEmpty)
                          const _VazioLista(
                            mensagem: 'Nenhuma encomenda retirada neste período.',
                          )
                        else
                          _ListaCardsEncomendas(
                            itens: lista,
                            cardGap: cardGap,
                            expandidoId: _expandidoId,
                            destaqueId: _destaqueId,
                            keyPara: _keyPara,
                            onAlternar: _alternarExpandido,
                          ),
                        SizedBox(height: sectionGap),
                        PaginacaoEncomendasMorador(
                          listagem: pagina,
                          pageSize: retiradasState.filtro.pageSize,
                          onPageSize: (v) => ref
                              .read(encomendasMoradorRetiradasProvider.notifier)
                              .definirItensPorPagina(v),
                          onPrevious: () => ref
                              .read(encomendasMoradorRetiradasProvider.notifier)
                              .definirPagina(pagina.page - 1),
                          onNext: () => ref
                              .read(encomendasMoradorRetiradasProvider.notifier)
                              .definirPagina(pagina.page + 1),
                        ),
                      ],
                    );
                  },
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _BotaoAutorizacoes extends StatelessWidget {
  const _BotaoAutorizacoes();

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final corFundo = isDark ? AppColors.bluePrimary : AppColors.blueDeep;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => context.push(AppRoute.encomendasAutorizacoesLista.path),
        borderRadius: BorderRadius.circular(28),
        child: Ink(
          height: 52,
          decoration: BoxDecoration(
            color: corFundo,
            borderRadius: BorderRadius.circular(28),
            boxShadow: [
              BoxShadow(
                color: corFundo.withValues(alpha: isDark ? 0.35 : 0.28),
                blurRadius: 14,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
            child: Row(
              children: [
                const Icon(
                  Icons.person_outline_rounded,
                  color: Colors.white,
                  size: 22,
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: Text(
                    'Autorizações de retirada',
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                        ),
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  color: Colors.white.withValues(alpha: 0.9),
                  size: 26,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ResumoEncomendas extends StatelessWidget {
  const _ResumoEncomendas({
    required this.async,
    required this.relax,
  });

  final AsyncValue<EncomendaResumoContagens> async;
  final double relax;

  @override
  Widget build(BuildContext context) {
    final contagens = async.maybeWhen(
      data: (c) => c,
      orElse: () => const EncomendaResumoContagens(
        pendentes: 0,
        retiradas: 0,
        canceladas: 0,
      ),
    );
    final loading = async.isLoading;

    return Row(
      children: [
        Expanded(
          child: _ResumoCard(
            valor: loading ? '—' : '${contagens.pendentes}',
            rotulo: 'Pendentes',
            icone: Icons.inventory_2_outlined,
            cor: HomeSurface.iconAccent(context),
            fundo: AppColors.brandAppCyan.withValues(
              alpha: Theme.of(context).brightness == Brightness.dark ? 0.18 : 0.1,
            ),
            borda: AppColors.brandAppCyan.withValues(alpha: 0.45),
            relax: relax,
          ),
        ),
        SizedBox(width: AppSpacing.xs + relax * 0.1),
        Expanded(
          child: _ResumoCard(
            valor: loading ? '—' : '${contagens.retiradas}',
            rotulo: 'Retiradas',
            icone: Icons.check_circle_outline_rounded,
            cor: AppColors.statusSuccess,
            fundo: AppColors.statusSuccessSurface.withValues(
              alpha: Theme.of(context).brightness == Brightness.dark ? 0.35 : 1,
            ),
            borda: AppColors.statusSuccess.withValues(alpha: 0.35),
            relax: relax,
          ),
        ),
      ],
    );
  }
}

class _ResumoCard extends StatelessWidget {
  const _ResumoCard({
    required this.valor,
    required this.rotulo,
    required this.icone,
    required this.cor,
    required this.fundo,
    required this.borda,
    required this.relax,
  });

  final String valor;
  final String rotulo;
  final IconData icone;
  final Color cor;
  final Color fundo;
  final Color borda;
  final double relax;

  @override
  Widget build(BuildContext context) {
    final iconSize = 20 + relax * 0.15;
    final valorSize = 22 + relax * 0.35;

    return Container(
      padding: EdgeInsets.symmetric(
        vertical: AppSpacing.sm + relax * 0.12,
        horizontal: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: fundo,
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        border: Border.all(color: borda),
        boxShadow: HomeSurface.minimalShadow(context),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icone, color: cor, size: iconSize),
          SizedBox(height: AppSpacing.xxs + relax * 0.05),
          Text(
            valor,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  color: cor,
                  fontWeight: FontWeight.w800,
                  fontSize: valorSize,
                  height: 1.1,
                ),
          ),
          const SizedBox(height: 2),
          Text(
            rotulo,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: cor,
                  fontWeight: FontWeight.w600,
                ),
          ),
        ],
      ),
    );
  }
}

class _EncomendaCard extends StatelessWidget {
  const _EncomendaCard({
    required this.item,
    required this.expandido,
    required this.destaque,
    required this.onAlternar,
  });

  final GuardaEncomendaResumo item;
  final bool expandido;
  final bool destaque;
  final VoidCallback onAlternar;

  bool get _pendente => item.situacao == SituacaoEncomendaCodigos.pendente;

  @override
  Widget build(BuildContext context) {
    final titulo = item.codigoEncomenda ?? 'Encomenda #${item.idGuardaEncomenda}';
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final faixa = AppColors.brandAppCyan;
    final destaqueCor = HomeSurface.iconAccent(context);
    final bordaExpandida = expandido || destaque;
    final duracaoAnim = const Duration(milliseconds: 280);

    return AnimatedContainer(
      duration: duracaoAnim,
      curve: Curves.easeInOut,
      decoration: BoxDecoration(
        color: HomeSurface.cardBackground(context),
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        border: bordaExpandida
            ? Border.all(
                color: destaqueCor.withValues(alpha: destaque ? 0.95 : 0.65),
                width: destaque ? 2 : 1.5,
              )
            : null,
        boxShadow: [
          if (bordaExpandida)
            BoxShadow(
              color: destaqueCor.withValues(alpha: isDark ? 0.35 : 0.22),
              blurRadius: destaque ? 18 : 12,
              spreadRadius: destaque ? 1 : 0,
              offset: const Offset(0, 4),
            )
          else
            ...HomeSurface.minimalShadow(context),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onAlternar,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(width: 4, color: faixa),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(
                          AppSpacing.sm,
                          AppSpacing.sm + 2,
                          AppSpacing.sm + 2,
                          AppSpacing.sm,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 44,
                                  height: 44,
                                  decoration: BoxDecoration(
                                    color: HomeSurface.iconAccent(context)
                                        .withValues(alpha: isDark ? 0.18 : 0.12),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Icon(
                                    Icons.inventory_2_outlined,
                                    color: HomeSurface.iconAccent(context),
                                    size: 23,
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.sm),
                                Expanded(
                                  child: Text(
                                    titulo,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleSmall
                                        ?.copyWith(
                                          color: HomeSurface.primaryText(context),
                                          fontWeight: FontWeight.w800,
                                          height: 1.2,
                                        ),
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.xs),
                                EncomendaSituacaoChip(pendente: _pendente),
                              ],
                            ),
                            const SizedBox(height: AppSpacing.sm),
                            if (item.dataHoraEntrada != null)
                              _LinhaDetalhe(
                                icone: Icons.calendar_today_outlined,
                                texto:
                                    'Recebida em: ${_formatarDataCurta(item.dataHoraEntrada!)}',
                              ),
                            if (item.transportadora != null &&
                                item.transportadora!.trim().isNotEmpty) ...[
                              const SizedBox(height: AppSpacing.xxs + 2),
                              _LinhaDetalhe(
                                icone: Icons.local_shipping_outlined,
                                texto: 'Transportadora: ${item.transportadora}',
                              ),
                            ],
                            if (!_pendente && item.dataHoraRetirada != null) ...[
                              const SizedBox(height: AppSpacing.xxs + 2),
                              _LinhaDetalhe(
                                icone: Icons.check_circle_outline_rounded,
                                texto:
                                    'Retirada em: ${formatarDataHoraLocal(item.dataHoraRetirada)}',
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          AnimatedCrossFade(
            duration: duracaoAnim,
            sizeCurve: Curves.easeInOut,
            crossFadeState: expandido
                ? CrossFadeState.showSecond
                : CrossFadeState.showFirst,
            firstChild: Padding(
              padding: const EdgeInsets.only(
                right: AppSpacing.sm,
                bottom: AppSpacing.sm,
                top: AppSpacing.xxs,
              ),
              child: Align(
                alignment: Alignment.centerRight,
                child: _BotaoChevron(
                  paraCima: false,
                  onTap: onAlternar,
                ),
              ),
            ),
            secondChild: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: AppSpacing.xxs),
                _SecaoInformacoesAdicionais(item: item, onRecolher: onAlternar),
                if (_pendente) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      AppSpacing.sm,
                      AppSpacing.sm,
                      AppSpacing.sm,
                      AppSpacing.sm + 2,
                    ),
                    child: _BotaoAutorizarRetirada(item: item),
                  ),
                ] else
                  const SizedBox(height: AppSpacing.sm),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static String _formatarDataCurta(DateTime dt) {
    final local = dt.toLocal();
    return '${local.day.toString().padLeft(2, '0')}/'
        '${local.month.toString().padLeft(2, '0')}/'
        '${local.year}';
  }
}

class _BotaoChevron extends StatelessWidget {
  const _BotaoChevron({
    required this.paraCima,
    required this.onTap,
  });

  final bool paraCima;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cor = HomeSurface.iconAccent(context);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Container(
          width: 34,
          height: 34,
          decoration: BoxDecoration(
            color: cor.withValues(
              alpha: Theme.of(context).brightness == Brightness.dark ? 0.22 : 0.1,
            ),
            shape: BoxShape.circle,
          ),
          child: Icon(
            paraCima ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded,
            color: cor,
            size: 24,
          ),
        ),
      ),
    );
  }
}

class _SecaoInformacoesAdicionais extends StatelessWidget {
  const _SecaoInformacoesAdicionais({
    required this.item,
    required this.onRecolher,
  });

  final GuardaEncomendaResumo item;
  final VoidCallback onRecolher;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fundo = HomeSurface.iconAccent(context)
        .withValues(alpha: isDark ? 0.14 : 0.07);

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: fundo,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.sm,
            AppSpacing.sm,
            AppSpacing.xs,
            AppSpacing.sm,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              InkWell(
                onTap: onRecolher,
                borderRadius: BorderRadius.circular(8),
                child: Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Informações adicionais',
                          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                                color: HomeSurface.primaryText(context),
                                fontWeight: FontWeight.w700,
                              ),
                        ),
                      ),
                      _BotaoChevron(paraCima: true, onTap: onRecolher),
                    ],
                  ),
                ),
              ),
              if (item.dataHoraEntrada != null)
                _LinhaDetalhe(
                  icone: Icons.schedule_outlined,
                  texto:
                      'Horário de recebimento: ${_formatarHora(item.dataHoraEntrada!)}',
                ),
              if (item.codigoRastreio != null &&
                  item.codigoRastreio!.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xxs + 2),
                _LinhaDetalhe(
                  icone: Icons.qr_code_2_outlined,
                  texto: 'Código de rastreio: ${item.codigoRastreio}',
                ),
              ],
              if (item.situacao == SituacaoEncomendaCodigos.retirado &&
                  item.dataHoraRetirada != null) ...[
                const SizedBox(height: AppSpacing.xxs + 2),
                _LinhaDetalhe(
                  icone: Icons.check_circle_outline_rounded,
                  texto:
                      'Retirada em: ${formatarDataHoraLocal(item.dataHoraRetirada)}',
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  static String _formatarHora(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:'
        '${local.minute.toString().padLeft(2, '0')}';
  }
}

class _BotaoAutorizarRetirada extends StatelessWidget {
  const _BotaoAutorizarRetirada({required this.item});

  final GuardaEncomendaResumo item;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final corFundo = isDark ? AppColors.bluePrimary : AppColors.blueDeep;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () {
          context.push(
            AppRoute.encomendaAutorizarPontual
                .autorizarPontualPathFor(item.idGuardaEncomenda),
            extra: <String, dynamic>{
              'idVinculoConcedente': item.idVinculoDestinatario,
              'codigoEncomenda': item.codigoEncomenda,
            },
          );
        },
        borderRadius: BorderRadius.circular(28),
        child: Ink(
          height: 48,
          decoration: BoxDecoration(
            color: corFundo,
            borderRadius: BorderRadius.circular(28),
            boxShadow: [
              BoxShadow(
                color: corFundo.withValues(alpha: isDark ? 0.32 : 0.24),
                blurRadius: 12,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.person_add_alt_1_outlined, color: Colors.white, size: 20),
              const SizedBox(width: AppSpacing.xs),
              Text(
                'Autorizar retirada',
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LinhaDetalhe extends StatelessWidget {
  const _LinhaDetalhe({required this.icone, required this.texto});

  final IconData icone;
  final String texto;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          icone,
          size: 16,
          color: HomeSurface.secondaryText(context),
        ),
        const SizedBox(width: AppSpacing.xs),
        Expanded(
          child: Text(
            texto,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: HomeSurface.secondaryText(context),
                  height: 1.35,
                ),
          ),
        ),
      ],
    );
  }
}

class _ListaCardsEncomendas extends ConsumerWidget {
  const _ListaCardsEncomendas({
    required this.itens,
    required this.cardGap,
    required this.expandidoId,
    required this.destaqueId,
    required this.keyPara,
    required this.onAlternar,
    this.vazio,
  });

  final List<GuardaEncomendaResumo> itens;
  final double cardGap;
  final int? expandidoId;
  final int? destaqueId;
  final GlobalKey Function(int id) keyPara;
  final void Function(int id) onAlternar;
  final String? vazio;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (itens.isEmpty) {
      return _VazioLista(
        mensagem: vazio ?? 'Nenhuma encomenda encontrada.',
      );
    }
    return Column(
      children: List.generate(itens.length, (index) {
        final item = itens[index];
        final expandido = expandidoId == item.idGuardaEncomenda;
        final pendente = item.situacao == SituacaoEncomendaCodigos.pendente;
        return Padding(
          key: keyPara(item.idGuardaEncomenda),
          padding: EdgeInsets.only(
            bottom: index < itens.length - 1 ? cardGap : 0,
          ),
          child: EncomendaVisualizadaMarker(
            idGuardaEncomenda: item.idGuardaEncomenda,
            ativo: expandido && pendente,
            child: _EncomendaCard(
              item: item,
              expandido: expandido,
              destaque: destaqueId == item.idGuardaEncomenda,
              onAlternar: () => onAlternar(item.idGuardaEncomenda),
            ),
          ),
        );
      }),
    );
  }
}

class _VazioLista extends StatelessWidget {
  const _VazioLista({this.mensagem = 'Nenhuma encomenda aguardando retirada.'});

  final String mensagem;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
      child: Text(
        mensagem,
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: HomeSurface.secondaryText(context),
            ),
      ),
    );
  }
}

class _ErroLista extends StatelessWidget {
  const _ErroLista({required this.mensagem});

  final String mensagem;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
      child: Text(
        mensagem,
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: HomeSurface.secondaryText(context),
            ),
      ),
    );
  }
}