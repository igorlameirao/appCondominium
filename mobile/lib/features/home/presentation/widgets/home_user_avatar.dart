import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../../../app/theme/app_colors.dart';
import '../../domain/models/home_models.dart';

class HomeUserAvatar extends StatelessWidget {
  const HomeUserAvatar({
    super.key,
    required this.resident,
    required this.photoBytes,
    this.radius = 19,
    this.onTap,
  });

  final HomeResidentContext resident;
  final Uint8List? photoBytes;
  final double radius;
  final VoidCallback? onTap;

  static String initialsFromName(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    final list = parts.toList();
    if (list.isEmpty) return '?';
    if (list.length == 1) {
      final token = list.first;
      return token.length >= 2
          ? token.substring(0, 2).toUpperCase()
          : token[0].toUpperCase();
    }
    return '${list.first[0]}${list.last[0]}'.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final assetPath = resident.avatarAssetPath;
    final bytes = photoBytes ?? resident.avatarPhotoBytes;
    final initials = initialsFromName(resident.displayName);

    final avatar = CircleAvatar(
      radius: radius,
      backgroundColor:
          isDark ? AppColors.navyCard : AppColors.neutral100,
      foregroundImage: bytes != null
          ? MemoryImage(bytes)
          : assetPath != null
              ? AssetImage(assetPath)
              : null,
      child: bytes == null && assetPath == null
          ? Text(
              initials,
              style: TextStyle(
                color: isDark ? AppColors.cyanSoft : AppColors.bluePrimary,
                fontWeight: FontWeight.w800,
                fontSize: radius * 0.72,
              ),
            )
          : null,
    );

    if (onTap == null) return avatar;

    return InkWell(
      onTap: onTap,
      customBorder: const CircleBorder(),
      child: avatar,
    );
  }
}