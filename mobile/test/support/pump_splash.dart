import 'package:flutter_test/flutter_test.dart';

/// Avança o relógio de teste para estabilizar animações curtas da splash.
Future<void> pumpPastSplashMinimum(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}