import 'package:appcondominium_mobile/shared/widgets/auth/auth_selectable_tile.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('em processamento exibe texto e indicador na opção',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AuthSelectableTile(
            title: 'Condomínio Beta',
            selected: false,
            processing: true,
            processingMessage: 'Trocando condomínio…',
            onTap: () {},
          ),
        ),
      ),
    );

    expect(find.text('Trocando condomínio…'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.byIcon(Icons.check_circle_rounded), findsNothing);
  });
}