import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../application/home_banners_notifier.dart';
import '../application/home_financial_access.dart';
import '../application/home_financial_visibility_notifier.dart';
import 'providers/home_providers.dart';
import 'theme/home_layout.dart';
import 'widgets/home_background.dart';
import 'widgets/home_bottom_navigation.dart';
import 'widgets/home_condominium_services_section.dart';
import 'widgets/home_featured_banner.dart';
import 'widgets/home_greeting.dart';
import 'widgets/home_header.dart';
import 'widgets/home_pending_section.dart';
import 'widgets/home_recent_activities_section.dart';
import 'widgets/home_unit_financial_card.dart';
import '../../context/presentation/context_switch_sheets.dart';
import 'widgets/home_drawer.dart';

/// Página inicial do morador — estrutura alinhada ao layout homologado.
class HomePage extends ConsumerStatefulWidget {
  const HomePage({super.key});

  @override
  ConsumerState<HomePage> createState() => _HomePageState();
}

class _HomePageState extends ConsumerState<HomePage> with WidgetsBindingObserver {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  HomeBannersNotifier? _bannersNotifier;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _bannersNotifier = ref.read(homeBannersNotifierProvider.notifier);
      _bannersNotifier!.syncFromAppStart();
      _updateHomeVisible();
      _syncBottomNavSelection();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _bannersNotifier?.onHomeVisibilityChanged(false);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _updateHomeVisible();
    }
    if (state == AppLifecycleState.detached ||
        state == AppLifecycleState.paused) {
      ref.read(homeFinancialRevealedProvider.notifier).hide();
    }
  }

  void _updateHomeVisible() {
    if (!mounted) return;
    final visible = ModalRoute.of(context)?.isCurrent ?? false;
    ref.read(homeBannersNotifierProvider.notifier).onHomeVisibilityChanged(visible);
    if (visible) {
      _syncBottomNavSelection();
    }
  }

  void _syncBottomNavSelection() {
    final inicioIndex = ref.read(homeBottomNavInicioIndexProvider);
    ref.read(homeBottomNavIndexProvider.notifier).state = inicioIndex;
  }

  Future<void> _onPullRefresh() async {
    await ref.read(homeBannersNotifierProvider.notifier).syncManual();
  }

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) => _updateHomeVisible());
    final data = ref.watch(homeScreenDataProvider);
    final navItems = ref.watch(homeBottomNavItemsProvider);
    final navIndex = ref.watch(homeBottomNavIndexProvider);
    final inicioIndex = ref.watch(homeBottomNavInicioIndexProvider);
    final comAcessoFinanceiro = ref.watch(homeUnitFinancialAccessProvider);

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      key: _scaffoldKey,
      drawer: const HomeDrawer(),
      backgroundColor: HomeBackground.baseColor(isDark),
      extendBody: false,
      body: LayoutBuilder(
        builder: (context, viewport) {
          return Stack(
            fit: StackFit.expand,
            children: [
              const HomeBackground(),
              SafeArea(
                bottom: false,
                child: RefreshIndicator(
                  onRefresh: _onPullRefresh,
                  child: CustomScrollView(
                    physics: const AlwaysScrollableScrollPhysics(
                      parent: ClampingScrollPhysics(),
                    ),
                    slivers: [
                      SliverPadding(
                        padding: EdgeInsets.fromLTRB(
                          HomeLayout.pageHorizontalPadding,
                          HomeLayout.pageTopPadding(viewport),
                          HomeLayout.pageHorizontalPadding,
                          HomeLayout.pageBottomPadding(viewport),
                        ),
                        sliver: SliverList(
                          delegate: SliverChildListDelegate.fixed([
                            HomeHeader(
                              condominium: data.condominium,
                              resident: data.resident,
                            ),
                            SizedBox(
                              height: HomeLayout.gapAfterHeader(viewport),
                            ),
                            HomeGreeting(
                              resident: data.resident,
                              viewport: viewport,
                              onUnitTap: () =>
                                  showTrocarUnidadeSheet(context, ref),
                            ),
                            SizedBox(
                              height: HomeLayout.gapAfterGreeting(viewport),
                            ),
                            if (data.featuredHighlights.isNotEmpty) ...[
                              HomeFeaturedBannerCarousel(
                                highlights: data.featuredHighlights,
                                viewport: viewport,
                              ),
                              SizedBox(
                                height: HomeLayout.gapAfterBanner(viewport),
                              ),
                            ],
                            HomePendingSection(viewport: viewport),
                            SizedBox(
                              height: HomeLayout.gapBetweenMajorSections(
                                viewport,
                              ),
                            ),
                            if (comAcessoFinanceiro)
                              HomeUnitFinancialCard(viewport: viewport)
                            else
                              HomeRecentActivitiesSection(viewport: viewport),
                            SizedBox(
                              height: HomeLayout.gapBetweenMajorSections(
                                viewport,
                              ),
                            ),
                            HomeCondominiumServicesSection(
                              items: data.condominiumServices,
                              viewport: viewport,
                              showFinanceiroTile: comAcessoFinanceiro,
                            ),
                          ]),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
      bottomNavigationBar: HomeBottomNavigation(
        items: navItems,
        selectedIndex: navIndex,
        inicioIndex: inicioIndex,
        onSelected: (index) =>
            ref.read(homeBottomNavIndexProvider.notifier).state = index,
        onMoreTap: () => _scaffoldKey.currentState?.openDrawer(),
      ),
    );
  }
}