import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/encomenda_autorizacao_providers.dart';
import '../application/encomenda_morador_providers.dart';
import '../data/encomenda_autorizacao_models.dart';
import '../data/encomenda_models.dart';
import 'encomenda_autorizacao_ui.dart';
import 'encomenda_morador_page_shell.dart';
import 'encomenda_visualizada_marker.dart';

class EncomendaDetalhePage extends ConsumerWidget {
  const EncomendaDetalhePage({required this.idGuardaEncomenda, super.key});

  final int idGuardaEncomenda;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(encomendaDetalheProvider(idGuardaEncomenda));
    final autAsync = ref.watch(encomendaAutorizacoesMoradorProvider);

    return EncomendaMoradorPageShell(
      title: 'Detalhe da encomenda',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: EncomendaVisualizadaMarker(
        idGuardaEncomenda: idGuardaEncomenda,
        ativo: true,
        child: async.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (err, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.lg),
            child: Text(
              err is AppFailure ? err.message : 'Não foi possível carregar a encomenda.',
              textAlign: TextAlign.center,
              style: TextStyle(color: HomeSurface.secondaryText(context)),
            ),
          ),
        ),
        data: (item) => autAsync.when(
          loading: () => const Center(child: AppLoadingIndicator()),
          error: (e, st) => _Conteudo(
            item: item,
            autorizacoesPontuais: const [],
          ),
          data: (todas) => _Conteudo(
            item: item,
            autorizacoesPontuais:
                autorizacoesPontuaisDaEncomenda(todas, idGuardaEncomenda),
          ),
        ),
      ),
      ),
    );
  }
}

class _Conteudo extends StatelessWidget {
  const _Conteudo({
    required this.item,
    required this.autorizacoesPontuais,
  });

  final GuardaEncomendaDetalhe item;
  final List<EncomendaAutorizacaoRetirada> autorizacoesPontuais;

  bool get _pendente => item.situacao == SituacaoEncomendaCodigos.pendente;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        HomeLayout.pageHorizontalPadding,
        AppSpacing.xs,
        HomeLayout.pageHorizontalPadding,
        AppSpacing.lg,
      ),
      children: [
        Container(
          decoration: HomeSurface.minimalCardDecoration(context),
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Text(
                      item.codigoEncomenda ?? '#${item.idGuardaEncomenda}',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  ),
                  EncomendaSituacaoChip(pendente: _pendente),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              if (item.dataHoraEntrada != null)
                _Linha(
                  label: 'Recebida em',
                  valor: formatarDataHoraLocal(item.dataHoraEntrada),
                ),
              if (item.dataHoraRetirada != null)
                _Linha(
                  label: 'Retirada em',
                  valor: formatarDataHoraLocal(item.dataHoraRetirada),
                ),
              if (item.transportadora != null && item.transportadora!.isNotEmpty)
                _Linha(label: 'Transportadora', valor: item.transportadora!),
              if (item.codigoRastreio != null && item.codigoRastreio!.isNotEmpty)
                _Linha(label: 'Rastreio', valor: item.codigoRastreio!),
            ],
          ),
        ),
        if (autorizacoesPontuais.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          Text(
            'Autorizações pontuais',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  color: HomeSurface.primaryText(context),
                  fontWeight: FontWeight.w700,
                ),
          ),
          const SizedBox(height: AppSpacing.xs),
          ...autorizacoesPontuais.map(
            (a) => Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.xs),
              child: Container(
                decoration: HomeSurface.minimalCardDecoration(context),
                padding: const EdgeInsets.all(AppSpacing.sm),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        AutorizacaoTipoChip(auth: a),
                        const Spacer(),
                        Text(
                          rotuloSituacaoAutorizacao(a, DateTime.now().toUtc()),
                          style: Theme.of(context).textTheme.labelMedium?.copyWith(
                                color: HomeSurface.secondaryText(context),
                              ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      a.nomeTerceiro ?? '—',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w600,
                          ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
        if (_pendente) ...[
          const SizedBox(height: AppSpacing.lg),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () {
                context.push(
                  AppRoute.encomendaAutorizarPontual
                      .autorizarPontualPathFor(item.idGuardaEncomenda),
                  extra: <String, dynamic>{
                    'idVinculoConcedente': item.idVinculoDestinatario,
                    'codigoEncomenda': item.codigoEncomenda,
                  },
                );
              },
              icon: const Icon(Icons.person_add_alt_1_outlined),
              label: const Text('Autorizar retirada'),
            ),
          ),
        ],
      ],
    );
  }
}

class _Linha extends StatelessWidget {
  const _Linha({required this.label, required this.valor});

  final String label;
  final String valor;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 112,
            child: Text(
              label,
              style: TextStyle(color: HomeSurface.secondaryText(context)),
            ),
          ),
          Expanded(
            child: Text(
              valor,
              style: TextStyle(color: HomeSurface.primaryText(context)),
            ),
          ),
        ],
      ),
    );
  }
}