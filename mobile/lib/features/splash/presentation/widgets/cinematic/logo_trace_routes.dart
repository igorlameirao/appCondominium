import 'dart:ui' as ui;

import 'package:flutter/material.dart';

/// Traçados de revelação — coordenadas do asset oficial 1254×1254.
class LogoTraceRoute {
  LogoTraceRoute({
    required Path path,
    required this.width,
    required this.startJson,
    required this.endJson,
    this.highlightGold = false,
  }) : metric = path.computeMetrics().single;

  final ui.PathMetric metric;
  final double width;
  final double startJson;
  final double endJson;
  final bool highlightGold;
}

final logoTraceRoutes = <LogoTraceRoute>[
  LogoTraceRoute(
    path: Path()
      ..moveTo(315, 931)
      ..lineTo(315, 504)
      ..lineTo(540, 349)
      ..lineTo(540, 553),
    width: 66,
    startJson: 0.05,
    endJson: 0.86,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(450, 1165)
      ..lineTo(450, 275)
      ..lineTo(756, 61)
      ..lineTo(756, 805),
    width: 75,
    startJson: 0.12,
    endJson: 1.20,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(675, 839)
      ..lineTo(675, 287)
      ..lineTo(911, 450)
      ..lineTo(911, 1065),
    width: 74,
    startJson: 0.35,
    endJson: 1.38,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(540, 1181)
      ..lineTo(540, 563)
      ..lineTo(452, 622)
      ..lineTo(675, 463),
    width: 64,
    startJson: 0.57,
    endJson: 1.38,
    highlightGold: true,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(433, 494)
      ..cubicTo(332, 553, 231, 628, 166, 735)
      ..cubicTo(137, 781, 120, 830, 135, 872)
      ..cubicTo(153, 940, 236, 952, 315, 938),
    width: 66,
    startJson: 1.00,
    endJson: 1.78,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(434, 570)
      ..cubicTo(341, 633, 261, 700, 219, 763)
      ..cubicTo(187, 818, 189, 868, 229, 903),
    width: 65,
    startJson: 1.08,
    endJson: 1.86,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(927, 458)
      ..cubicTo(976, 479, 1024, 517, 1039, 560),
    width: 69,
    startJson: 1.10,
    endJson: 1.85,
    highlightGold: true,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(808, 366)
      ..cubicTo(908, 350, 1020, 365, 1062, 432)
      ..cubicTo(1110, 511, 1056, 611, 979, 688)
      ..cubicTo(861, 804, 658, 890, 453, 928)
      ..cubicTo(321, 953, 214, 958, 150, 905)
      ..cubicTo(109, 871, 134, 814, 151, 775),
    width: 91,
    startJson: 1.17,
    endJson: 2.24,
    highlightGold: true,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(805, 366)
      ..cubicTo(956, 350, 1085, 370, 1110, 473)
      ..cubicTo(1155, 632, 1005, 755, 831, 859)
      ..cubicTo(640, 974, 444, 1039, 319, 1033)
      ..cubicTo(228, 1033, 162, 997, 130, 937)
      ..cubicTo(112, 903, 119, 860, 125, 842),
    width: 68,
    startJson: 1.26,
    endJson: 2.30,
  ),
  LogoTraceRoute(
    path: Path()
      ..moveTo(326, 1124)
      ..cubicTo(511, 1118, 728, 1034, 905, 925)
      ..cubicTo(981, 878, 1054, 811, 1088, 763)
      ..cubicTo(1080, 864, 1005, 973, 919, 1047)
      ..cubicTo(801, 1148, 671, 1205, 552, 1192)
      ..cubicTo(465, 1193, 384, 1172, 326, 1124),
    width: 94,
    startJson: 1.52,
    endJson: 2.44,
  ),
];