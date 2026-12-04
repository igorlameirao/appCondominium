import 'package:flutter/material.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../data/data_validade_autorizacao.dart';
import '../data/encomenda_autorizacao_models.dart';

String rotuloTipoAutorizacao(EncomendaAutorizacaoRetirada auth) {
  return auth.isPontual ? 'Pontual' : 'Permanente';
}

String rotuloSituacaoAutorizacao(
  EncomendaAutorizacaoRetirada auth,
  DateTime agoraUtc,
) {
  if (auth.situacao == SituacaoAutorizacaoRetiradaCodigos.revogada) {
    return 'Revogada';
  }
  if (auth.situacao == SituacaoAutorizacaoRetiradaCodigos.usada) {
    return 'Utilizada';
  }
  final val = auth.dataValidade;
  if (val != null && !agoraUtc.isBefore(val.toUtc())) {
    return 'Expirada';
  }
  if (auth.situacao == SituacaoAutorizacaoRetiradaCodigos.ativa) {
    return 'Ativa';
  }
  return 'Encerrada';
}

Color corTipoAutorizacao(BuildContext context, EncomendaAutorizacaoRetirada auth) {
  if (auth.isPontual) {
    return HomeSurface.iconAccent(context);
  }
  return AppColors.brandAppCyan;
}

/// Linha de validade ou encomenda pontual para o card da listagem.
String linhaSubtituloValidadeAutorizacao(EncomendaAutorizacaoRetirada auth) {
  if (auth.isPontual) {
    final id = auth.idGuardaEncomenda;
    return id != null ? 'Encomenda #$id' : 'Encomenda —';
  }
  if (auth.dataValidade == null) {
    return 'Validade: Sem data de término';
  }
  return 'Validade: ${formatarValidadeAutorizacao(auth.dataValidade)}';
}

IconData iconeTipoAutorizacao(EncomendaAutorizacaoRetirada auth) {
  return auth.isPontual ? Icons.local_shipping_outlined : Icons.all_inclusive;
}

class AutorizacaoTipoChip extends StatelessWidget {
  const AutorizacaoTipoChip({required this.auth, super.key});

  final EncomendaAutorizacaoRetirada auth;

  @override
  Widget build(BuildContext context) {
    final cor = corTipoAutorizacao(context, auth);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xxs + 1,
      ),
      decoration: BoxDecoration(
        color: cor.withValues(alpha: isDark ? 0.2 : 0.12),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: cor.withValues(alpha: isDark ? 0.45 : 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(iconeTipoAutorizacao(auth), size: 14, color: cor),
          const SizedBox(width: AppSpacing.xxs),
          Text(
            rotuloTipoAutorizacao(auth),
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: cor,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}

Color corRotuloSituacaoAutorizacao(BuildContext context, String rotulo) {
  final isDark = Theme.of(context).brightness == Brightness.dark;
  switch (rotulo) {
    case 'Ativa':
      return isDark ? AppColors.statusSuccess.withValues(alpha: 0.9) : AppColors.statusSuccess;
    case 'Revogada':
    case 'Expirada':
      return isDark ? AppColors.statusDanger.withValues(alpha: 0.9) : AppColors.statusDanger;
    case 'Utilizada':
      return HomeSurface.secondaryText(context);
    default:
      return HomeSurface.secondaryText(context);
  }
}

Color fundoRotuloSituacaoAutorizacao(BuildContext context, String rotulo) {
  final isDark = Theme.of(context).brightness == Brightness.dark;
  switch (rotulo) {
    case 'Ativa':
      return isDark
          ? AppColors.statusSuccess.withValues(alpha: 0.22)
          : AppColors.statusSuccessSurface;
    case 'Revogada':
    case 'Expirada':
      return isDark
          ? AppColors.statusDanger.withValues(alpha: 0.2)
          : AppColors.statusDangerSurface;
    default:
      return HomeSurface.iconAccent(context).withValues(alpha: isDark ? 0.15 : 0.08);
  }
}

IconData? iconeRotuloSituacaoAutorizacao(String rotulo) {
  switch (rotulo) {
    case 'Ativa':
      return Icons.check_rounded;
    case 'Revogada':
      return Icons.block_rounded;
    case 'Utilizada':
      return Icons.done_all_rounded;
    case 'Expirada':
      return Icons.schedule_rounded;
    default:
      return null;
  }
}

class AutorizacaoSituacaoChip extends StatelessWidget {
  const AutorizacaoSituacaoChip({
    required this.auth,
    required this.agoraUtc,
    super.key,
  });

  final EncomendaAutorizacaoRetirada auth;
  final DateTime agoraUtc;

  @override
  Widget build(BuildContext context) {
    final rotulo = rotuloSituacaoAutorizacao(auth, agoraUtc);
    final cor = corRotuloSituacaoAutorizacao(context, rotulo);
    final fundo = fundoRotuloSituacaoAutorizacao(context, rotulo);
    final icone = iconeRotuloSituacaoAutorizacao(rotulo);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xxs + 1,
      ),
      decoration: BoxDecoration(
        color: fundo,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: cor.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icone != null) ...[
            Icon(icone, size: 14, color: cor),
            const SizedBox(width: AppSpacing.xxs),
          ],
          Text(
            rotulo,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: cor,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}

String formatarDataHoraLocal(DateTime? dt) {
  if (dt == null) return '—';
  final local = dt.toLocal();
  final data =
      '${local.day.toString().padLeft(2, '0')}/${local.month.toString().padLeft(2, '0')}/${local.year}';
  final hora =
      '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  return '$data às $hora';
}

/// Exibição da validade permanente (último dia civil).
String formatarValidadeAutorizacao(DateTime? dt) => formatarDataTerminoAutorizacao(dt);

class EncomendaSituacaoChip extends StatelessWidget {
  const EncomendaSituacaoChip({required this.pendente, super.key});

  final bool pendente;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cor = pendente
        ? AppColors.brandAppCyan
        : (isDark
            ? AppColors.statusSuccess.withValues(alpha: 0.95)
            : AppColors.statusSuccess);
    final fundo = pendente
        ? cor.withValues(alpha: isDark ? 0.18 : 0.12)
        : (isDark
            ? AppColors.statusSuccess.withValues(alpha: 0.22)
            : AppColors.statusSuccessSurface);
    final label = pendente ? 'Pendente' : 'Retirada';
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xxs + 2,
      ),
      decoration: BoxDecoration(
        color: fundo,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: cor.withValues(alpha: 0.4)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!pendente) ...[
            Icon(Icons.check_rounded, size: 14, color: cor),
            const SizedBox(width: AppSpacing.xxs),
          ],
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: cor,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}