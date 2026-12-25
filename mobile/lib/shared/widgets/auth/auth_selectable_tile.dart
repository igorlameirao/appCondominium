import 'package:flutter/material.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';

/// Item selecionável para listas de condomínio/perfil no fluxo de login.
class AuthSelectableTile extends StatelessWidget {
  const AuthSelectableTile({
    super.key,
    required this.title,
    this.subtitle,
    required this.onTap,
    this.selected = false,
    this.enabled = true,
    this.processing = false,
    this.processingMessage,
  });

  final String title;
  final String? subtitle;
  final VoidCallback onTap;
  final bool selected;
  final bool enabled;
  final bool processing;
  final String? processingMessage;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final borderColor = selected
        ? AppColors.cyanBright
        : (isDark
            ? Colors.white.withValues(alpha: 0.12)
            : AppColors.neutral100);

    return Material(
      color: selected
          ? AppColors.cyanBright.withValues(alpha: isDark ? 0.14 : 0.08)
          : (isDark
              ? Colors.white.withValues(alpha: 0.06)
              : Colors.white.withValues(alpha: 0.92)),
      borderRadius: BorderRadius.circular(AppSpacing.fieldRadius),
      child: InkWell(
        onTap: enabled && !processing ? onTap : null,
        borderRadius: BorderRadius.circular(AppSpacing.fieldRadius),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm + 2,
            vertical: AppSpacing.sm,
          ),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppSpacing.fieldRadius),
            border: Border.all(color: borderColor, width: selected ? 1.5 : 1),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: isDark
                            ? AppColors.textMutedDark
                            : AppColors.textNavy,
                      ),
                    ),
                    if (processing &&
                        processingMessage != null &&
                        processingMessage!.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        processingMessage!,
                        style: TextStyle(
                          fontSize: 12,
                          color: isDark
                              ? AppColors.textMutedDark
                              : AppColors.textMutedLight,
                        ),
                      ),
                    ] else if (subtitle != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        subtitle!,
                        style: TextStyle(
                          fontSize: 12,
                          color: isDark
                              ? AppColors.textMutedDark
                              : AppColors.textMutedLight,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (processing)
                const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else if (selected)
                const Icon(
                  Icons.check_circle_rounded,
                  color: AppColors.cyanBright,
                  size: 20,
                ),
            ],
          ),
        ),
      ),
    );
  }
}