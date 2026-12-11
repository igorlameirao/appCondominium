import 'package:flutter/material.dart';

import '../../../../app/theme/app_colors.dart';

/// Selo «Em breve» sobreposto à base do ícone (serviços e rodapé).
class HomeComingSoonBadge extends StatelessWidget {
  const HomeComingSoonBadge({
    super.key,
    this.fontSize = 7,
    this.compact = false,
  });

  final double fontSize;
  /// Rodapé: uma linha, mínima altura, sem deslocar rótulo.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark
        ? AppColors.goldAccent.withValues(alpha: 0.22)
        : const Color(0xFFFFF4D6);
    final fg = isDark ? AppColors.goldAccent : const Color(0xFF8A6D1D);
    final size = compact ? (fontSize < 6.5 ? fontSize : 6.0) : fontSize;

    return Container(
      constraints: BoxConstraints(maxWidth: compact ? 40 : 52),
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 2 : 3,
        vertical: compact ? 0 : 1,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(compact ? 3 : 4),
        border: Border.all(
          color: fg.withValues(alpha: 0.35),
          width: 0.5,
        ),
      ),
      child: Text(
        'Em breve',
        maxLines: 1,
        overflow: TextOverflow.clip,
        softWrap: false,
        style: TextStyle(
          color: fg,
          fontSize: size,
          fontWeight: FontWeight.w700,
          height: 1,
          letterSpacing: compact ? -0.2 : 0,
        ),
      ),
    );
  }
}