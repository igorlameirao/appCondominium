import 'package:appcondominium_mobile/app/theme/theme_mode_controller.dart';
import 'package:appcondominium_mobile/features/home/application/home_financial_access.dart';
import 'package:appcondominium_mobile/features/home/application/home_recent_activities_provider.dart';
import 'package:appcondominium_mobile/features/home/presentation/home_page.dart';
import 'package:appcondominium_mobile/features/home/presentation/providers/conta_foto_perfil_provider.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = await SharedPreferences.getInstance();
  });

  Future<void> pumpHome(
    WidgetTester tester, {
    required double logicalWidth,
    Brightness brightness = Brightness.light,
    bool financialAccess = false,
  }) async {
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    tester.view.physicalSize = Size(
      logicalWidth,
      financialAccess ? 1000 : 800,
    );
    tester.view.devicePixelRatio = 1.0;

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          homeUnitFinancialAccessProvider.overrideWithValue(financialAccess),
          homeRecentActivitiesAsyncProvider.overrideWith((ref) async => const []),
          contaFotoPerfilProvider.overrideWith((ref) async => null),
        ],
        child: MaterialApp(
          theme: ThemeData(brightness: brightness, useMaterial3: true),
          home: const HomePage(),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
  }

  for (final width in const [360.0, 393.0, 430.0]) {
    testWidgets(
      'Home sem acesso financeiro sem overflow em ${width.toInt()}dp',
      (tester) async {
        await pumpHome(tester, logicalWidth: width);
        expect(tester.takeException(), isNull);
        expect(find.text('Minhas Pendências'), findsOneWidget);
        expect(find.text('Últimas atividades'), findsOneWidget);
        expect(find.text('Serviços do condomínio'), findsOneWidget);
        expect(find.text('Controle de acesso'), findsOneWidget);
        expect(find.text('Financeiro'), findsNothing);
        expect(find.text('Acesso Rápido'), findsNothing);
        expect(find.text('Assembleia Geral Ordinária'), findsOneWidget);
        expect(find.text('Financeiro da Unidade'), findsNothing);
      },
    );

    testWidgets(
      'Home com acesso financeiro exibe card em ${width.toInt()}dp',
      (tester) async {
        await pumpHome(
          tester,
          logicalWidth: width,
          financialAccess: true,
        );
        expect(tester.takeException(), isNull);
        expect(find.text('Financeiro da Unidade'), findsOneWidget);
        expect(find.text('Últimas atividades'), findsNothing);
      },
    );

    testWidgets(
      'Home tema escuro sem overflow em ${width.toInt()}dp',
      (tester) async {
        await pumpHome(
          tester,
          logicalWidth: width,
          brightness: Brightness.dark,
        );
        expect(tester.takeException(), isNull);
        expect(find.text('Serviços do condomínio'), findsOneWidget);
      },
    );
  }
}