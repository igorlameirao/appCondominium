import 'package:appcondominium_mobile/features/home/data/home_demo_data.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_bottom_navigation.dart';
import 'package:appcondominium_mobile/features/home/presentation/widgets/home_condominium_services_section.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Capturas para homologação visual (executar: flutter test --update-goldens test/home_homologacao_golden_test.dart).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const viewport = BoxConstraints(maxWidth: 393);

  Future<void> pumpFrame(
    WidgetTester tester, {
    required Widget body,
    Widget? bottomBar,
  }) async {
  addTearDown(tester.view.resetPhysicalSize);
    tester.view.physicalSize = const Size(393, 640);
    tester.view.devicePixelRatio = 1.0;
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: true, brightness: Brightness.light),
        home: Scaffold(
          body: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: SizedBox(width: 393, child: body),
          ),
          bottomNavigationBar: bottomBar,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('golden serviços sem financeiro', (tester) async {
    await pumpFrame(
      tester,
      body: HomeCondominiumServicesSection(
        items: HomeDemoData.screen.condominiumServices,
        viewport: viewport,
        showFinanceiroTile: false,
      ),
    );
    await expectLater(
      find.byType(HomeCondominiumServicesSection),
      matchesGoldenFile('goldens/home_servicos_sem_financeiro.png'),
    );
  });

  testWidgets('golden serviços com financeiro', (tester) async {
    await pumpFrame(
      tester,
      body: HomeCondominiumServicesSection(
        items: HomeDemoData.screen.condominiumServices,
        viewport: viewport,
        showFinanceiroTile: true,
      ),
    );
    await expectLater(
      find.byType(HomeCondominiumServicesSection),
      matchesGoldenFile('goldens/home_servicos_com_financeiro.png'),
    );
  });

  testWidgets('golden rodapé sem financeiro', (tester) async {
    await pumpFrame(
      tester,
      body: const SizedBox.shrink(),
      bottomBar: HomeBottomNavigation(
        items: HomeDemoData.bottomNavItemsWithoutFinancialAccess,
        selectedIndex: 2,
        inicioIndex: 2,
        onSelected: (_) {},
        onMoreTap: () {},
      ),
    );
    await expectLater(
      find.byType(HomeBottomNavigation),
      matchesGoldenFile('goldens/home_rodape_sem_financeiro.png'),
    );
  });

  testWidgets('golden rodapé com financeiro', (tester) async {
    await pumpFrame(
      tester,
      body: const SizedBox.shrink(),
      bottomBar: HomeBottomNavigation(
        items: HomeDemoData.bottomNavItemsWithFinancialAccess,
        selectedIndex: 2,
        inicioIndex: 2,
        onSelected: (_) {},
        onMoreTap: () {},
      ),
    );
    await expectLater(
      find.byType(HomeBottomNavigation),
      matchesGoldenFile('goldens/home_rodape_com_financeiro.png'),
    );
  });
}