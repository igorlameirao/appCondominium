import 'package:appcondominium_mobile/features/home/application/home_financial_access.dart';
import 'package:appcondominium_mobile/features/home/application/home_financial_visibility_notifier.dart';
import 'package:appcondominium_mobile/features/home/application/home_section_collapse_store.dart';
import 'package:appcondominium_mobile/features/home/application/home_recent_activities_provider.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_unit_financial_card.dart';
import 'package:appcondominium_mobile/features/home/data/home_demo_data.dart';
import 'package:appcondominium_mobile/features/home/domain/models/home_models.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_bottom_navigation.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_condominium_services_section.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_recent_activities_section.dart';
import 'package:appcondominium_mobile/app/theme/theme_mode_controller.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const viewport = BoxConstraints(maxWidth: 393, maxHeight: 800);

  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = await SharedPreferences.getInstance();
  });

  Widget wrap({
    required Widget child,
    List<Override> overrides = const [],
  }) {
  final allOverrides = [
    sharedPreferencesProvider.overrideWithValue(prefs),
    ...overrides,
  ];
    return ProviderScope(
      overrides: allOverrides,
      child: MaterialApp(
        theme: ThemeData(useMaterial3: true, brightness: Brightness.light),
        home: Scaffold(
          body: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: child,
          ),
          bottomNavigationBar: overrides.isEmpty ? null : null,
        ),
      ),
    );
  }

  testWidgets('serviços sem acesso financeiro não lançam e mantêm grade', (tester) async {
    await tester.pumpWidget(
      wrap(
        child: HomeCondominiumServicesSection(
          items: HomeDemoData.screen.condominiumServices,
          viewport: viewport,
          showFinanceiroTile: false,
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(find.text('Serviços do condomínio'), findsOneWidget);
    expect(find.text('Encomendas'), findsOneWidget);
    expect(find.text('Documentos'), findsOneWidget);
    expect(find.text('Reservas'), findsOneWidget);
    expect(find.text('Financeiro'), findsNothing);
  });

  testWidgets('serviços com acesso financeiro exibem tile Financeiro', (tester) async {
    await tester.pumpWidget(
      wrap(
        child: HomeCondominiumServicesSection(
          items: HomeDemoData.screen.condominiumServices,
          viewport: viewport,
          showFinanceiroTile: true,
        ),
      ),
    );
    expect(find.text('Financeiro'), findsOneWidget);
  });

  testWidgets('últimas atividades — vazio', (tester) async {
    await tester.pumpWidget(
      wrap(
        overrides: [
          homeRecentActivitiesAsyncProvider.overrideWith((ref) async => const []),
        ],
        child: const HomeRecentActivitiesSection(viewport: viewport),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Nenhuma movimentação recente.'), findsOneWidget);
  });

  testWidgets('últimas atividades — sucesso com itens', (tester) async {
    await tester.pumpWidget(
      wrap(
        overrides: [
          homeRecentActivitiesAsyncProvider.overrideWith(
            (ref) async => [
              HomeActivityItem(
                id: 'a1',
                kind: HomeActivityKind.encomendaRecebida,
                title: 'ENC-99',
                description: 'Recebida na portaria',
                occurredAt: DateTime(2026, 11, 1, 14, 30),
                routePath: '/encomendas',
              ),
            ],
          ),
        ],
        child: const HomeRecentActivitiesSection(viewport: viewport),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('ENC-99'), findsOneWidget);
  });

  testWidgets('últimas atividades — erro', (tester) async {
    await tester.pumpWidget(
      wrap(
        overrides: [
          homeRecentActivitiesAsyncProvider.overrideWith(
            (ref) async => throw StateError('falha simulada'),
          ),
        ],
        child: const HomeRecentActivitiesSection(viewport: viewport),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Não foi possível carregar as atividades.'), findsOneWidget);
    expect(find.text('Tentar novamente'), findsOneWidget);
  });

  testWidgets('card financeiro mascarado sem skeleton de loading', (tester) async {
    await tester.pumpWidget(
      wrap(
        overrides: [
          homeFinancialPreviewDataEnabledProvider.overrideWithValue(true),
        ],
        child: const HomeUnitFinancialCard(viewport: viewport),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(r'R$ •••,••'), findsOneWidget);
    expect(find.text('Evolução dos últimos 6 meses'), findsOneWidget);
  });

  testWidgets('card financeiro revela preview em build de teste', (tester) async {
    await tester.pumpWidget(
      wrap(
        overrides: [
          homeFinancialPreviewDataEnabledProvider.overrideWithValue(true),
          homeFinancialRevealedProvider.overrideWith(() => _AlwaysRevealed()),
        ],
        child: const HomeUnitFinancialCard(viewport: viewport),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(r'R$ 820,00'), findsOneWidget);
    expect(find.text('Evolução dos últimos 6 meses'), findsOneWidget);
    expect(find.text('Ver cobranças'), findsOneWidget);
    expect(find.textContaining('Valor mensal'), findsOneWidget);
    expect(find.textContaining('A vencer'), findsOneWidget);
    expect(find.text('820'), findsWidgets);
  });

  testWidgets('serviços recolhem pelo cabeçalho sem perder título', (tester) async {
    await tester.pumpWidget(
      wrap(
        child: HomeCondominiumServicesSection(
          items: HomeDemoData.screen.condominiumServices,
          viewport: viewport,
          showFinanceiroTile: false,
        ),
      ),
    );
    expect(find.text('Encomendas'), findsOneWidget);
    await tester.tap(find.text('Serviços do condomínio'));
    await tester.pumpAndSettle();
    expect(find.text('Serviços do condomínio'), findsOneWidget);
    expect(find.text('Encomendas'), findsNothing);
    final stored = prefs.getBool(
      HomeSectionCollapseStore.keyFor(null, HomeSectionCollapseKey.services),
    );
    expect(stored, isFalse);
  });

  testWidgets('rodapé: cinco itens iguais e Início no centro', (tester) async {
    const width = 393.0;
    addTearDown(tester.view.resetPhysicalSize);
    tester.view.physicalSize = const Size(width, 200);
    tester.view.devicePixelRatio = 1.0;

    Future<Offset> centerOf(String label) async {
      final finder = find.text(label);
      expect(finder, findsOneWidget);
      final box = tester.renderObject<RenderBox>(finder);
      return box.localToGlobal(box.size.center(Offset.zero));
    }

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          bottomNavigationBar: HomeBottomNavigation(
            items: HomeDemoData.bottomNavItemsWithoutFinancialAccess,
            selectedIndex: 2,
            inicioIndex: 2,
            onSelected: (_) {},
            onMoreTap: () {},
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Reservas'), findsOneWidget);
    final inicio4 = await centerOf('Início');
    expect(inicio4.dx, closeTo(width / 2, 8));

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          bottomNavigationBar: HomeBottomNavigation(
            items: HomeDemoData.bottomNavItemsWithFinancialAccess,
            selectedIndex: 2,
            inicioIndex: 2,
            onSelected: (_) {},
            onMoreTap: () {},
          ),
        ),
      ),
    );
    await tester.pump();
    final inicio5 = await centerOf('Início');
    expect(inicio5.dx, closeTo(width / 2, 8));
  });
}

class _AlwaysRevealed extends HomeFinancialVisibilityNotifier {
  @override
  bool build() => true;
}