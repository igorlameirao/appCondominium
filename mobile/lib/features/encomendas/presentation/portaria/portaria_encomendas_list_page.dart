import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../lookup/data/cadastro_lookup_models.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../application/encomenda_portaria_providers.dart';
import '../../data/encomenda_codigos.dart';
import '../../data/encomenda_models.dart';
import '../encomenda_autorizacao_ui.dart';
import '../encomenda_morador_page_shell.dart';

class PortariaEncomendasListPage extends ConsumerStatefulWidget {
  const PortariaEncomendasListPage({super.key});

  @override
  ConsumerState<PortariaEncomendasListPage> createState() =>
      _PortariaEncomendasListPageState();
}

class _PortariaEncomendasListPageState
    extends ConsumerState<PortariaEncomendasListPage> {
  final _codigoCtrl = TextEditingController();
  bool _filtrosAbertos = false;
  int? _filtroSituacao;
  int? _filtroUnidade;
  int? _filtroDestinatario;

  @override
  void dispose() {
    _codigoCtrl.dispose();
    super.dispose();
  }

  void _aplicarFiltros() {
    ref.read(portariaListaNotifierProvider.notifier).aplicarFiltros(
          PortariaListaFiltros(
            situacao: _filtroSituacao,
            idUnidade: _filtroUnidade,
            idVinculoDestinatario: _filtroDestinatario,
            codigo: _codigoCtrl.text.trim().isEmpty ? null : _codigoCtrl.text.trim(),
          ),
        );
  }

  void _limparFiltros() {
    setState(() {
      _filtroSituacao = null;
      _filtroUnidade = null;
      _filtroDestinatario = null;
      _codigoCtrl.clear();
    });
    ref.read(portariaListaNotifierProvider.notifier).aplicarFiltros(
          const PortariaListaFiltros(),
        );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeVerGuardaEncomenda) {
      return EncomendaMoradorPageShell(
        title: 'Encomendas da portaria',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: Center(
          child: Text(
            'Sem permissão para visualizar encomendas da portaria.',
            textAlign: TextAlign.center,
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
      );
    }

    final lista = ref.watch(portariaListaNotifierProvider);
    final contagens = ref.watch(portariaEncomendaContagensProvider);
    final unidades = ref.watch(portariaUnidadesLookupProvider);
    final podeIncluir = auth.podeIncluirGuardaEncomenda;
    final podeAlterar = auth.podeAlterarGuardaEncomenda;

    return EncomendaMoradorPageShell(
      title: 'Controle de encomendas',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      actions: [
        if (podeAlterar)
          IconButton(
            tooltip: 'Validar passaporte',
            onPressed: () => context.push(
              '${AppRoute.portariaEncomendasRetirar.path}?modo=passaporte',
            ),
            icon: Icon(Icons.qr_code_scanner, color: HomeSurface.primaryText(context)),
          ),
        if (podeIncluir)
          IconButton(
            tooltip: 'Receber encomenda',
            onPressed: () => context.push(AppRoute.portariaEncomendaReceber.path),
            icon: Icon(Icons.add_box_outlined, color: HomeSurface.primaryText(context)),
          ),
      ],
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(portariaEncomendaContagensProvider);
          await ref.read(portariaListaNotifierProvider.notifier).recarregar();
        },
        child: CustomScrollView(
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(
                HomeLayout.pageHorizontalPadding,
                AppSpacing.sm,
                HomeLayout.pageHorizontalPadding,
                AppSpacing.sm,
              ),
              sliver: SliverToBoxAdapter(
                child: contagens.when(
                  loading: () => const SizedBox.shrink(),
                  error: (_, _) => const SizedBox.shrink(),
                  data: (c) => _CardPendentes(count: c.pendentes),
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(
                horizontal: HomeLayout.pageHorizontalPadding,
              ),
              sliver: SliverToBoxAdapter(child: _painelFiltros(unidades)),
            ),
            if (lista.carregando && lista.itens.isEmpty)
              const SliverFillRemaining(
                child: Center(child: AppLoadingIndicator()),
              )
            else if (lista.erro != null && lista.itens.isEmpty)
              SliverFillRemaining(
                child: Center(
                  child: Text(
                    lista.erro!,
                    style: TextStyle(color: HomeSurface.secondaryText(context)),
                  ),
                ),
              )
            else if (lista.itens.isEmpty)
              SliverFillRemaining(
                child: Center(
                  child: Text(
                    'Nenhuma encomenda encontrada.',
                    style: TextStyle(color: HomeSurface.secondaryText(context)),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.xs,
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.xl,
                ),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, index) {
                      if (index == lista.itens.length) {
                        if (lista.carregandoMais) {
                          return const Padding(
                            padding: EdgeInsets.all(AppSpacing.md),
                            child: Center(child: AppLoadingIndicator()),
                          );
                        }
                        if (lista.temMais) {
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            ref
                                .read(portariaListaNotifierProvider.notifier)
                                .carregarMais();
                          });
                        }
                        return const SizedBox(height: AppSpacing.lg);
                      }
                      final item = lista.itens[index];
                      return _EncomendaCard(
                        item: item,
                        rotuloUnidade: _rotuloUnidade(unidades, item.idUnidade),
                        podeAlterar: podeAlterar,
                        onDetalhe: () => context.push(
                          AppRoute.portariaEncomendaDetalhe
                              .portariaDetalheFor(item.idGuardaEncomenda),
                        ),
                        onRetirar: () => context.push(
                          AppRoute.portariaEncomendasRetirar
                              .portariaRetirarFor(item.idGuardaEncomenda),
                        ),
                      );
                    },
                    childCount: lista.itens.length + 1,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  String _rotuloUnidade(AsyncValue<List<UnidadeLookupItem>> unidades, int? idUnidade) {
    if (idUnidade == null) return '—';
    return unidades.maybeWhen(
      data: (lista) {
        for (final u in lista) {
          if (u.idUnidade == idUnidade) return u.rotulo;
        }
        return 'Unidade $idUnidade';
      },
      orElse: () => 'Unidade $idUnidade',
    );
  }

  Widget _painelFiltros(AsyncValue<List<UnidadeLookupItem>> unidades) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ExpansionTile(
          tilePadding: EdgeInsets.zero,
          initiallyExpanded: _filtrosAbertos,
          onExpansionChanged: (v) => setState(() => _filtrosAbertos = v),
          title: Text(
            'Filtros',
            style: TextStyle(
              color: HomeSurface.primaryText(context),
              fontWeight: FontWeight.w700,
            ),
          ),
          children: [
            DropdownButtonFormField<int?>(
              decoration: const InputDecoration(labelText: 'Situação'),
              initialValue: _filtroSituacao,
              items: const [
                DropdownMenuItem(value: null, child: Text('Todas')),
                DropdownMenuItem(
                  value: EncomendaCodigos.situacaoPendente,
                  child: Text('Pendentes'),
                ),
                DropdownMenuItem(
                  value: EncomendaCodigos.situacaoRetirado,
                  child: Text('Retiradas'),
                ),
              ],
              onChanged: (v) => setState(() => _filtroSituacao = v),
            ),
            const SizedBox(height: AppSpacing.sm),
            unidades.when(
              loading: () => const LinearProgressIndicator(),
              error: (_, _) => const SizedBox.shrink(),
              data: (lista) => DropdownButtonFormField<int?>(
                decoration: const InputDecoration(labelText: 'Unidade'),
                initialValue: _filtroUnidade,
                isExpanded: true,
                items: [
                  const DropdownMenuItem(value: null, child: Text('Todas')),
                  ...lista.map(
                    (u) => DropdownMenuItem(
                      value: u.idUnidade,
                      child: Text(u.rotulo, overflow: TextOverflow.ellipsis),
                    ),
                  ),
                ],
                onChanged: (v) => setState(() {
                  _filtroUnidade = v;
                  _filtroDestinatario = null;
                }),
              ),
            ),
            if (_filtroUnidade != null) ...[
              const SizedBox(height: AppSpacing.sm),
              _DestinatarioFiltro(
                idUnidade: _filtroUnidade!,
                value: _filtroDestinatario,
                onChanged: (v) => setState(() => _filtroDestinatario = v),
              ),
            ],
            const SizedBox(height: AppSpacing.sm),
            TextField(
              controller: _codigoCtrl,
              decoration: const InputDecoration(
                labelText: 'Código',
                hintText: 'ENC-...',
              ),
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _aplicarFiltros(),
            ),
            const SizedBox(height: AppSpacing.md),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: _aplicarFiltros,
                    child: const Text('Filtrar'),
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: OutlinedButton(
                    onPressed: _limparFiltros,
                    child: const Text('Limpar'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
        ),
      ],
    );
  }
}

class _CardPendentes extends StatelessWidget {
  const _CardPendentes({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: HomeSurface.minimalCardDecoration(context),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Row(
        children: [
          Icon(Icons.inventory_2_outlined, color: HomeSurface.iconAccent(context)),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Aguardando retirada',
                  style: TextStyle(
                    color: HomeSurface.secondaryText(context),
                    fontSize: 13,
                  ),
                ),
                Text(
                  '$count',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: HomeSurface.primaryText(context),
                        fontWeight: FontWeight.w800,
                      ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DestinatarioFiltro extends ConsumerWidget {
  const _DestinatarioFiltro({
    required this.idUnidade,
    required this.value,
    required this.onChanged,
  });

  final int idUnidade;
  final int? value;
  final ValueChanged<int?> onChanged;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final moradores = ref.watch(portariaMoradoresUnidadeProvider(idUnidade));
    return moradores.when(
      loading: () => const LinearProgressIndicator(),
      error: (_, _) => const SizedBox.shrink(),
      data: (lista) => DropdownButtonFormField<int?>(
        decoration: const InputDecoration(labelText: 'Destinatário'),
        initialValue: value,
        isExpanded: true,
        items: [
          const DropdownMenuItem(value: null, child: Text('Todos')),
          ...lista.map(
            (m) => DropdownMenuItem(
              value: m.idVinculo,
              child: Text(m.nome ?? 'Vínculo ${m.idVinculo}'),
            ),
          ),
        ],
        onChanged: onChanged,
      ),
    );
  }
}

class _EncomendaCard extends StatelessWidget {
  const _EncomendaCard({
    required this.item,
    required this.rotuloUnidade,
    required this.podeAlterar,
    required this.onDetalhe,
    required this.onRetirar,
  });

  final GuardaEncomendaResumo item;
  final String rotuloUnidade;
  final bool podeAlterar;
  final VoidCallback onDetalhe;
  final VoidCallback onRetirar;

  bool get _pendente => item.situacao == EncomendaCodigos.situacaoPendente;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onDetalhe,
          borderRadius: BorderRadius.circular(14),
          child: Ink(
            decoration: HomeSurface.minimalCardDecoration(context),
            padding: const EdgeInsets.all(AppSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        item.codigoEncomenda ?? '#${item.idGuardaEncomenda}',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w800,
                              color: HomeSurface.primaryText(context),
                            ),
                      ),
                    ),
                    EncomendaSituacaoChip(pendente: _pendente),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(rotuloUnidade, style: TextStyle(color: HomeSurface.secondaryText(context))),
                if (item.rotuloLocalArmazenamento?.isNotEmpty == true)
                  Text(
                    item.rotuloLocalArmazenamento!,
                    style: TextStyle(color: HomeSurface.secondaryText(context), fontSize: 13),
                  ),
                if (item.dataHoraEntrada != null)
                  Text(
                    'Entrada: ${formatarDataHoraLocal(item.dataHoraEntrada)}',
                    style: TextStyle(color: HomeSurface.secondaryText(context), fontSize: 13),
                  ),
                const SizedBox(height: AppSpacing.sm),
                Row(
                  children: [
                    TextButton(onPressed: onDetalhe, child: const Text('Detalhes')),
                    if (_pendente && podeAlterar) ...[
                      const SizedBox(width: AppSpacing.xs),
                      TextButton(
                        onPressed: onRetirar,
                        child: const Text('Retirar'),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}