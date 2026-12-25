import 'package:flutter/material.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../encomendas/presentation/encomenda_autorizacao_ui.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../data/veiculo_models.dart';

const finalidadesEntradaVeiculo = <int, String>{
  1: 'Morador',
  2: 'Proprietário não residente',
  3: 'Visitante',
  4: 'Prestador de serviço',
  5: 'Colaborador do condomínio',
  6: 'Veículo do condomínio',
};

const rotulosStatusVaga = <int, String>{
  1: 'Ativo',
  2: 'Inativo',
  3: 'Interditada',
};

const coresVeiculo = <int, String>{
  1: 'Amarelo',
  2: 'Azul',
  3: 'Bege',
  4: 'Branco',
  5: 'Cinza',
  6: 'Dourado',
  7: 'Fantasia',
  8: 'Grená',
  9: 'Laranja',
  10: 'Marrom',
  11: 'Prata',
  12: 'Preto',
  13: 'Rosa',
  14: 'Roxo',
  15: 'Verde',
  16: 'Vermelho',
};

String rotuloCorVeiculo(int cor) => coresVeiculo[cor] ?? '—';

String rotuloStatusVaga(int status) =>
    rotulosStatusVaga[status] ?? 'Status $status';

bool finalidadeExigeUnidade(int finalidade) =>
    finalidade >= 1 && finalidade <= 4;

String rotuloTipoSaidaHistorico(bool saidaAvulsa) =>
    saidaAvulsa ? 'Sem entrada registrada' : 'Normal';

String rotuloFinalidadeEntrada(int? codigo) {
  if (codigo == null) return '';
  return finalidadesEntradaVeiculo[codigo] ?? '';
}

/// Card de ocupação do condomínio (normal, no limite ou excedido).
class VeiculoOcupacaoCard extends StatelessWidget {
  const VeiculoOcupacaoCard({
    required this.presentes,
    required this.capacidade,
    super.key,
  });

  final int presentes;
  final int? capacidade;

  @override
  Widget build(BuildContext context) {
    final cap = capacidade;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    Color accent = AppColors.statusSuccess;
    String situacao = 'Ocupação dentro do limite';

    if (cap != null && cap > 0) {
      if (presentes > cap) {
        accent = AppColors.statusDanger;
        situacao = 'Capacidade excedida';
      } else if (presentes >= cap) {
        accent = AppColors.goldAccent;
        situacao = 'Capacidade atingida';
      }
    }

    final surface = HomeSurface.cardDecoration(context);
    return Container(
      decoration: surface.copyWith(
        border: Border.all(color: accent.withValues(alpha: isDark ? 0.45 : 0.35)),
      ),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Row(
        children: [
          Icon(Icons.local_parking_rounded, color: accent, size: 32),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Veículos presentes',
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: HomeSurface.primaryText(context),
                      ),
                ),
                const SizedBox(height: 4),
                Text(
                  cap == null
                      ? '$presentes ${_plural(presentes, 'veículo', 'veículos')} no condomínio'
                      : '$presentes de $cap ${_plural(cap, 'vaga', 'vagas')}',
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: accent,
                      ),
                ),
                Text(
                  situacao,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: HomeSurface.secondaryText(context),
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

class VeiculosSectionTitle extends StatelessWidget {
  const VeiculosSectionTitle(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm, top: AppSpacing.xs),
      child: Text(
        label,
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w800,
              color: HomeSurface.primaryText(context),
            ),
      ),
    );
  }
}

class VeiculoPlacaTile extends StatelessWidget {
  const VeiculoPlacaTile({
    required this.placa,
    required this.linhas,
    this.trailing,
    this.destaquePresente = false,
    super.key,
  });

  final String placa;
  final List<String> linhas;
  final Widget? trailing;
  final bool destaquePresente;

  @override
  Widget build(BuildContext context) {
    final decoration = HomeSurface.cardDecoration(context);
  return Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.sm),
      decoration: decoration,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.xs,
        ),
        title: Row(
          children: [
            Expanded(
              child: Text(
                placa,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.6,
                    ),
              ),
            ),
            if (destaquePresente)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: AppColors.statusSuccess.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Text(
                  'Presente',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: AppColors.statusSuccess,
                  ),
                ),
              ),
          ],
        ),
        subtitle: linhas.isEmpty
            ? null
            : Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: linhas
                      .map(
                        (l) => Text(
                          l,
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: HomeSurface.secondaryText(context),
                              ),
                        ),
                      )
                      .toList(),
                ),
              ),
        trailing: trailing,
      ),
    );
  }
}

String formatarDataHoraVeiculo(DateTime dt) =>
    formatarDataHoraLocal(dt);

String _plural(int n, String um, String muitos) => n == 1 ? um : muitos;

class VeiculoAtalhoListaTile extends StatelessWidget {
  const VeiculoAtalhoListaTile({
    required this.titulo,
    required this.subtitulo,
    required this.icone,
    required this.onTap,
    super.key,
  });

  final String titulo;
  final String subtitulo;
  final IconData icone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final decoration = HomeSurface.cardDecoration(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Ink(
            decoration: decoration,
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.sm + 2,
            ),
            child: Row(
              children: [
                Icon(icone, color: HomeSurface.iconAccent(context)),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        titulo,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                      Text(
                        subtitulo,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: HomeSurface.secondaryText(context),
                            ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  color: HomeSurface.secondaryText(context),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class VeiculoStatusVagaChip extends StatelessWidget {
  const VeiculoStatusVagaChip({required this.status, super.key});

  final int status;

  @override
  Widget build(BuildContext context) {
    Color cor = AppColors.statusSuccess;
    if (status == 2) {
      cor = HomeSurface.secondaryText(context);
    } else if (status == 3) {
      cor = AppColors.statusDanger;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: cor.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        rotuloStatusVaga(status),
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: cor,
        ),
      ),
    );
  }
}

class VeiculoPaginacaoBar extends StatelessWidget {
  const VeiculoPaginacaoBar({
    required this.page,
    required this.totalPages,
    required this.totalCount,
    required this.onPrevious,
    required this.onNext,
    super.key,
  });

  final int page;
  final int totalPages;
  final int totalCount;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    final cor = HomeSurface.iconAccent(context);
    final rotulo = totalPages == 0 ? '0 de 0' : '$page de $totalPages';
    return DecoratedBox(
      decoration: HomeSurface.cardDecoration(context),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.xs,
        ),
        child: Row(
          children: [
            Text(
              '$totalCount ${_plural(totalCount, 'registro', 'registros')}',
              style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: HomeSurface.secondaryText(context),
                  ),
            ),
            const Spacer(),
            Text(
              rotulo,
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
            ),
            IconButton(
              onPressed: onPrevious,
              icon: Icon(Icons.chevron_left_rounded, color: cor),
              visualDensity: VisualDensity.compact,
            ),
            IconButton(
              onPressed: onNext,
              icon: Icon(Icons.chevron_right_rounded, color: cor),
              visualDensity: VisualDensity.compact,
            ),
          ],
        ),
      ),
    );
  }
}

class VeiculoPesquisaDetalheCard extends StatelessWidget {
  const VeiculoPesquisaDetalheCard({
    required this.veiculo,
    super.key,
  });

  final VeiculoDetalheOperacional veiculo;

  @override
  Widget build(BuildContext context) {
    final modelo = veiculo.rotuloModelo;
    final metas = <_MetaLinha>[
      if (veiculo.unidadeRotulo != null && veiculo.unidadeRotulo!.isNotEmpty)
        _MetaLinha('Unidade', veiculo.unidadeRotulo!),
      if (veiculo.tipoNome.isNotEmpty) _MetaLinha('Tipo', veiculo.tipoNome),
      if (modelo.isNotEmpty) _MetaLinha('Modelo', modelo),
      if (veiculo.cor > 0) _MetaLinha('Cor', rotuloCorVeiculo(veiculo.cor)),
      if (veiculo.presente && veiculo.dataHoraEntrada != null)
        _MetaLinha(
          'Entrada',
          formatarDataHoraVeiculo(veiculo.dataHoraEntrada!),
        ),
    ];

    final situacao = veiculo.presente
        ? 'Presente no condomínio'
        : !veiculo.ativo
            ? 'Cadastro inativo'
            : 'Disponível para entrada';

    return Container(
      decoration: HomeSurface.cardDecoration(context),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  veiculo.placa,
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1,
                      ),
                ),
              ),
              if (veiculo.presente)
                const _ChipPresente()
              else if (!veiculo.ativo)
                _ChipSituacao(
                  label: 'Inativo',
                  cor: AppColors.statusDanger,
                )
              else
                _ChipSituacao(
                  label: 'Disponível',
                  cor: AppColors.statusSuccess,
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            situacao,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: HomeSurface.secondaryText(context),
                ),
          ),
          if (metas.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            ...metas.map(
              (m) => Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 72,
                      child: Text(
                        m.rotulo,
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: HomeSurface.secondaryText(context),
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ),
                    Expanded(child: Text(m.valor)),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _MetaLinha {
  const _MetaLinha(this.rotulo, this.valor);
  final String rotulo;
  final String valor;
}

class _ChipPresente extends StatelessWidget {
  const _ChipPresente();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: AppColors.statusSuccess.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: const Text(
        'Presente',
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: AppColors.statusSuccess,
        ),
      ),
    );
  }
}

class _ChipSituacao extends StatelessWidget {
  const _ChipSituacao({required this.label, required this.cor});

  final String label;
  final Color cor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: cor.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: cor,
        ),
      ),
    );
  }
}

class VeiculosProcessingOverlay extends StatelessWidget {
  const VeiculosProcessingOverlay({required this.visivel, this.mensagem, super.key});

  final bool visivel;
  final String? mensagem;

  @override
  Widget build(BuildContext context) {
    if (!visivel) return const SizedBox.shrink();
    return Positioned.fill(
      child: ColoredBox(
        color: Colors.black.withValues(alpha: 0.25),
        child: Center(
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const CircularProgressIndicator(),
                  if (mensagem != null) ...[
                    const SizedBox(height: AppSpacing.md),
                    Text(mensagem!),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}