import 'package:flutter/material.dart';

IconData iconBannerSubtitulo({String? codigoIcone, int codigoCategoria = 1}) {
  final cod = (codigoIcone ?? '').trim().toLowerCase();
  if (cod.isNotEmpty) return _mapearFeather(cod);

  return switch (codigoCategoria) {
    2 => Icons.calendar_month_outlined,
    3 => Icons.settings_outlined,
    4 => Icons.notifications_none_rounded,
    5 => Icons.warning_amber_rounded,
    6 => Icons.shield_outlined,
    7 => Icons.image_outlined,
    8 => Icons.rocket_launch_outlined,
    _ => Icons.chat_bubble_outline_rounded,
  };
}

IconData iconBannerLateral({String? codigoIcone, int codigoCategoria = 1}) {
  final cod = (codigoIcone ?? '').trim().toLowerCase();
  if (cod.isNotEmpty) return _mapearFeather(cod);
  return iconBannerSubtitulo(codigoCategoria: codigoCategoria);
}

IconData _mapearFeather(String nome) {
  return switch (nome) {
    'calendar' => Icons.calendar_month_outlined,
    'settings' => Icons.settings_outlined,
    'bell' => Icons.notifications_none_rounded,
    'alert' => Icons.warning_amber_rounded,
    'shield' => Icons.shield_outlined,
    'image' => Icons.image_outlined,
    'rocket' => Icons.rocket_launch_outlined,
    'message-square' => Icons.chat_bubble_outline_rounded,
    'chevron-right' => Icons.chevron_right_rounded,
    _ => Icons.image_outlined,
  };
}