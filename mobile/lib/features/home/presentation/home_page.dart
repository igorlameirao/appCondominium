import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../application/home_banners_notifier.dart';
import 'providers/home_providers.dart';
import 'theme/home_layout.dart';
import 'widgets/home_background.dart';
import 'widgets/home_bottom_navigation.dart';
import 'widgets/home_featured_banner.dart';
import 'widgets/home_greeting.dart';
import 'widgets/home_header.dart';
import 'widgets/home_main_shortcuts.dart';
import 'widgets/home_pending_section.dart';
import '../../context/presentation/context_switch_sheets.dart';
import 'widgets/home_drawer.dart';
import 'widgets/home_quick_access_section.dart';

/// Página inicial demonstrativa — estrutura pronta para dados reais.
class HomePage extends ConsumerStatefulWidget {
  const HomePage({super.key});

  @override
  ConsumerState<HomePage> createState() => _HomePageState();
}

class _HomePageState extends ConsumerState<HomePage> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(homeBannersNotifierProvider.notifier).syncFromAppStart();
      _updateHomeVisible();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    ref.read(homeBannersNotifierProvider.notifier).onHomeVisibilityChanged(false);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _updateHomeVisible();
    }
  }

  void _updateHomeVisible() {
    if (!mounted) return;
    final visible = ModalRoute.of(context)?.isCurrent ?? false;
    ref.read(homeBannersNotifierProvider.notifier).onHomeVisibilityChanged(visible);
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

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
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
                            HomeMainShortcuts(
                              items: data.mainShortcuts,
                              viewport: viewport,
                            ),
                            SizedBox(
                              height: HomeLayout.gapBetweenMajorSections(
                                viewport,
                              ),
                            ),
                            HomePendingSection(viewport: viewport),
                            SizedBox(
                              height: HomeLayout.gapBetweenMajorSections(
                                viewport,
                              ),
                            ),
                            HomeQuickAccessSection(
                              items: data.quickAccessItems,
                              viewport: viewport,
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
        onSelected: (index) =>
            ref.read(homeBottomNavIndexProvider.notifier).state = index,
      ),
    );
  }
}