import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../context/presentation/home_context_switch_availability.dart';
import '../../domain/models/home_models.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';

class HomeGreeting extends ConsumerWidget {
  const HomeGreeting({
    super.key,
    required this.resident,
    required this.viewport,
    this.onUnitTap,
  });

  final HomeResidentContext resident;
  final BoxConstraints viewport;
  final VoidCallback? onUnitTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final trocaContextoBloqueada =
        ref.watch(homePrincipalCarregandoParaTrocaContextoProvider);
    final unitTap =
        trocaContextoBloqueada ? null : onUnitTap;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Olá, ${resident.displayName}!',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                color: HomeSurface.primaryText(context),
                fontWeight: FontWeight.w800,
                fontSize: HomeLayout.greetingTitleFontSize(viewport),
                height: 1.12,
              ),
        ),
        SizedBox(height: HomeLayout.greetingSubtitleGap(viewport)),
        InkWell(
          onTap: unitTap,
          borderRadius: BorderRadius.circular(8),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 2),
            child: Row(
              children: [
                Icon(
                  Icons.person_outline_rounded,
                  size: 16,
                  color: HomeSurface.secondaryText(context),
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    resident.unitLabel == 'Sem unidade vinculada'
                        ? resident.roleLabel
                        : '${resident.roleLabel} • ${resident.unitLabel}',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: HomeSurface.secondaryText(context),
                          fontWeight: FontWeight.w500,
                        ),
                  ),
                ),
                if (unitTap != null)
                  Icon(
                    Icons.swap_horiz_rounded,
                    size: 16,
                    color: HomeSurface.secondaryText(context),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}