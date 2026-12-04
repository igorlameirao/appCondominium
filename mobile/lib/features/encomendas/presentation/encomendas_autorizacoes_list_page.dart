import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/network/api_exception.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/encomenda_autorizacao_providers.dart';
import '../data/encomenda_autorizacao_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_autorizacao_ui.dart';
import 'encomenda_morador_page_shell.dart';
import 'encomenda_passaporte_page.dart';
import '../data/encomenda_passaporte_models.dart';

class EncomendasAutorizacoesListPage extends ConsumerStatefulWidget {
  const EncomendasAutorizacoesListPage({super.key});

  @override
  ConsumerState<EncomendasAutorizacoesListPage> createState() =>
      _EncomendasAutorizacoesListPageState();
}

class _EncomendasAutorizacoesListPageState
    extends ConsumerState<EncomendasAutorizacoesListPage> {
  int _abaEncerradas = 0;

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(encomendaAutorizacoesMoradorProvider);
    final idPessoa = idPessoaSessaoAtual(ref);

    return EncomendaMoradorPageShell(
      title: 'Autorizações de retirada',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: async.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (err, _) => _MensagemCentral(
          texto: err is ApiException
              ? err.message
              : 'Não foi possível carregar as autorizações.',
        ),
        data: (lista) {
          final agora = DateTime.now().toUtc();
          final vigentes =
              lista.where((a) => a.estaVigenteAgora(agora)).toList();
          final encerradas =
              lista.where((a) => a.foiEncerrada(agora)).toList();

          return _ListaAutorizacoesCorpo(
            abaEncerradas: _abaEncerradas,
            onAbaChanged: (v) => setState(() => _abaEncerradas = v),
            vigentes: vigentes,
            encerradas: encerradas,
            idPessoa: idPessoa,
            onNova: () => context.push(AppRoute.encomendaAutorizacaoNova.path),
            onRevogar: (auth) => _confirmarRevogar(context, ref, auth),
          );
        },
      ),
    );
  }

  Future<void> _confirmarRevogar(
    BuildContext context,
    WidgetRef ref,
    EncomendaAutorizacaoRetirada auth,
  ) async {
    final nome = auth.nomeTerceiro ?? 'terceiro';
    final confirmou = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Revogar autorização?'),
        content: Text(
          'A pessoa autorizada ($nome) não poderá mais usar esta autorização na portaria.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancelar'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Revogar'),
          ),
        ],
      ),
    );
    if (confirmou != true || !context.mounted) return;

    try {
      await ref.read(encomendaRepositoryProvider).revogarAutorizacao(
            auth.idAutorizacaoRetirada,
          );
      invalidarCachesAutorizacaoEncomenda(
        ref,
        idGuardaEncomenda: auth.idGuardaEncomenda,
      );
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Autorização revogada.')),
        );
      }
    } catch (e) {
      if (!context.mounted) return;
      final msg = e is ApiException ? e.message : 'Não foi possível revogar.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
  }
}

class _ListaAutorizacoesCorpo extends StatelessWidget {
  const _ListaAutorizacoesCorpo({
    required this.abaEncerradas,
    required this.onAbaChanged,
    required this.vigentes,
    required this.encerradas,
    required this.idPessoa,
    required this.onNova,
    required this.onRevogar,
  });

  final int abaEncerradas;
  final ValueChanged<int> onAbaChanged;
  final List<EncomendaAutorizacaoRetirada> vigentes;
  final List<EncomendaAutorizacaoRetirada> encerradas;
  final int? idPessoa;
  final VoidCallback onNova;
  final void Function(EncomendaAutorizacaoRetirada auth) onRevogar;

  @override
  Widget build(BuildContext context) {
    final exibirEncerradas = abaEncerradas == 1;
    final itens = exibirEncerradas ? encerradas : vigentes;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        HomeLayout.pageHorizontalPadding,
        AppSpacing.xxs,
        HomeLayout.pageHorizontalPadding,
        AppSpacing.lg,
      ),
      children: [
        Text(
          'Pessoas autorizadas por você a retirar suas encomendas na portaria.',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: HomeSurface.secondaryText(context),
                height: 1.35,
              ),
        ),
        const SizedBox(height: AppSpacing.md),
        SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: onNova,
            style: FilledButton.styleFrom(
              backgroundColor: HomeSurface.iconAccent(context),
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm + 2),
              shape: const StadiumBorder(),
            ),
            icon: const Icon(Icons.add_rounded, size: 22),
            label: const Text(
              'Nova autorização',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        _SeletorAtivasEncerradas(
          indice: abaEncerradas,
          totalAtivas: vigentes.length,
          totalEncerradas: encerradas.length,
          onChanged: onAbaChanged,
        ),
        const SizedBox(height: AppSpacing.sm),
        if (itens.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: AppSpacing.xl),
            child: _MensagemListaVazia(encerradas: exibirEncerradas),
          )
        else
          ...itens.map(
            (a) => Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.sm),
              child: _AutorizacaoCard(
                auth: a,
                podeRevogar: moradorPodeRevogarAutorizacao(a, idPessoa),
                onRevogar: () => onRevogar(a),
              ),
            ),
          ),
      ],
    );
  }
}

class _SeletorAtivasEncerradas extends StatelessWidget {
  const _SeletorAtivasEncerradas({
    required this.indice,
    required this.totalAtivas,
    required this.totalEncerradas,
    required this.onChanged,
  });

  final int indice;
  final int totalAtivas;
  final int totalEncerradas;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final divisor = HomeSurface.listDivider(context);
    final accent = HomeSurface.iconAccent(context);

    return Container(
      decoration: BoxDecoration(
        color: HomeSurface.cardBackground(context).withValues(alpha: 0.65),
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        border: Border.all(
          color: divisor,
        ),
      ),
      child: IntrinsicHeight(
        child: Row(
          children: [
            Expanded(
              child: _AbaFiltro(
                selecionada: indice == 0,
                rotulo: 'Ativas ($totalAtivas)',
                accent: accent,
                onTap: () => onChanged(0),
              ),
            ),
            VerticalDivider(
              width: 1,
              thickness: 1,
              color: divisor,
            ),
            Expanded(
              child: _AbaFiltro(
                selecionada: indice == 1,
                rotulo: 'Encerradas ($totalEncerradas)',
                accent: accent,
                onTap: () => onChanged(1),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AbaFiltro extends StatelessWidget {
  const _AbaFiltro({
    required this.selecionada,
    required this.rotulo,
    required this.accent,
    required this.onTap,
  });

  final bool selecionada;
  final String rotulo;
  final Color accent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
          decoration: BoxDecoration(
            color: selecionada
                ? accent.withValues(alpha: isDark ? 0.22 : 0.1)
                : Colors.transparent,
            border: Border(
              bottom: BorderSide(
                color: selecionada ? accent : Colors.transparent,
                width: 3,
              ),
            ),
          ),
          alignment: Alignment.center,
          child: Text(
            rotulo,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: selecionada
                      ? HomeSurface.primaryText(context)
                      : HomeSurface.secondaryText(context),
                  fontWeight: selecionada ? FontWeight.w700 : FontWeight.w500,
                ),
          ),
        ),
      ),
    );
  }
}

class _AutorizacaoCard extends ConsumerWidget {
  const _AutorizacaoCard({
    required this.auth,
    required this.podeRevogar,
    this.onRevogar,
  });

  final EncomendaAutorizacaoRetirada auth;
  final bool podeRevogar;
  final VoidCallback? onRevogar;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final agora = DateTime.now().toUtc();
    final somenteLeituraPortaria =
        !podeRevogar && auth.situacao == SituacaoAutorizacaoRetiradaCodigos.ativa;
    final accentBar = auth.isPontual
        ? HomeSurface.iconAccent(context)
        : AppColors.brandAppCyan;
    final subtitulo = linhaSubtituloValidadeAutorizacao(auth);
    final mostrarIconeCalendario = !auth.isPontual;

    return Container(
      decoration: BoxDecoration(
        color: HomeSurface.cardBackground(context),
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        boxShadow: HomeSurface.minimalShadow(context),
        border: Border.all(
          color: Theme.of(context).brightness == Brightness.dark
              ? Colors.white.withValues(alpha: 0.06)
              : AppColors.neutral100.withValues(alpha: 0.85),
        ),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(width: 4, color: accentBar),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.sm,
                    AppSpacing.sm,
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
                            width: 40,
                            height: 40,
                            alignment: Alignment.center,
                            decoration: HomeSurface.shortcutIconBoxDecoration(context),
                            child: Icon(
                              Icons.person_outline_rounded,
                              size: 22,
                              color: HomeSurface.iconAccent(context),
                            ),
                          ),
                          const SizedBox(width: AppSpacing.xs),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  auth.nomeTerceiro ?? '—',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context)
                                      .textTheme
                                      .titleSmall
                                      ?.copyWith(
                                        color: HomeSurface.primaryText(context),
                                        fontWeight: FontWeight.w800,
                                      ),
                                ),
                                const SizedBox(height: AppSpacing.xxs + 2),
                                AutorizacaoTipoChip(auth: auth),
                              ],
                            ),
                          ),
                          const SizedBox(width: AppSpacing.xxs),
                          AutorizacaoSituacaoChip(auth: auth, agoraUtc: agora),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Row(
                        children: [
                          Icon(
                            mostrarIconeCalendario
                                ? Icons.calendar_today_outlined
                                : Icons.inventory_2_outlined,
                            size: 15,
                            color: HomeSurface.secondaryText(context),
                          ),
                          const SizedBox(width: AppSpacing.xxs + 2),
                          Expanded(
                            child: Text(
                              subtitulo,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: HomeSurface.secondaryText(context),
                                  ),
                            ),
                          ),
                        ],
                      ),
                      if (somenteLeituraPortaria) ...[
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          'Cadastrada pela portaria (somente leitura).',
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: HomeSurface.secondaryText(context),
                                fontStyle: FontStyle.italic,
                              ),
                        ),
                      ],
                      if (podeRevogar && auth.estaVigenteAgora(agora)) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Divider(
                          height: 1,
                          thickness: 1,
                          color: HomeSurface.listDivider(context),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton.icon(
                            onPressed: () => _gerarPassaporte(context, ref),
                            icon: const Icon(Icons.qr_code_2_outlined, size: 18),
                            label: const Text('Gerar passaporte'),
                          ),
                        ),
                      ],
                      if (podeRevogar && onRevogar != null) ...[
                        Align(
                          alignment: Alignment.centerRight,
                          child: OutlinedButton.icon(
                            onPressed: onRevogar,
                            style: OutlinedButton.styleFrom(
                              foregroundColor: HomeSurface.iconAccent(context),
                              side: BorderSide(
                                color: HomeSurface.iconAccent(context)
                                    .withValues(alpha: 0.45),
                              ),
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppSpacing.sm + 2,
                                vertical: AppSpacing.xs,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(20),
                              ),
                              visualDensity: VisualDensity.compact,
                            ),
                            icon: const Icon(Icons.delete_outline_rounded, size: 18),
                            label: const Text(
                              'Revogar',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                          ),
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
    );
  }

  Future<void> _gerarPassaporte(BuildContext context, WidgetRef ref) async {
    final idAuth = auth.idAutorizacaoRetirada;
    if (idAuth == null) return;
    if (auth.isPontual) {
      await emitirPassaportePontualDialog(context, ref, idsAutorizacao: [idAuth]);
      return;
    }
    final horas = await showDialog<int>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Gerar passaporte'),
        content: const Text('Validade padrão 24 horas.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.pop(ctx, 24), child: const Text('Gerar')),
        ],
      ),
    );
    if (horas == null || !context.mounted) return;
    try {
      final pass = await ref.read(encomendaRepositoryProvider).emitirPassaporte(
            EmitirPassaporteRetiradaRequest(idAutorizacao: idAuth, validadeHoras: horas),
          );
      if (!context.mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => EncomendaPassaportePage(passaporte: pass),
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Não foi possível gerar.')),
      );
    }
  }
}

class _MensagemListaVazia extends StatelessWidget {
  const _MensagemListaVazia({required this.encerradas});

  final bool encerradas;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(
          Icons.assignment_ind_outlined,
          size: 44,
          color: HomeSurface.iconAccent(context).withValues(alpha: 0.55),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          encerradas
              ? 'Nenhuma autorização encerrada.'
              : 'Nenhuma autorização ativa no momento.',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: HomeSurface.secondaryText(context),
              ),
        ),
      ],
    );
  }
}

class _MensagemCentral extends StatelessWidget {
  const _MensagemCentral({required this.texto});

  final String texto;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Text(
          texto,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: HomeSurface.secondaryText(context),
              ),
        ),
      ),
    );
  }
}