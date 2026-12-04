import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../home/presentation/theme/home_surface.dart';
import '../../home/presentation/widgets/home_background.dart';

/// Scaffold de telas de encomendas/autorizações com status bar alinhada (Configurações da conta).
class EncomendaMoradorPageShell extends StatelessWidget {
  const EncomendaMoradorPageShell({
    required this.title,
    required this.body,
    this.leading,
    this.actions,
    this.resizeToAvoidBottomInset = true,
    super.key,
  });

  final String title;
  final Widget body;
  final Widget? leading;
  final List<Widget>? actions;
  final bool resizeToAvoidBottomInset;

  @override
  Widget build(BuildContext context) {
    final overlayStyle = HomeSurface.systemUiOverlayStyle(context);
    final pageBackground = HomeSurface.pageBackground(context);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlayStyle,
      child: Scaffold(
        backgroundColor: pageBackground,
        resizeToAvoidBottomInset: resizeToAvoidBottomInset,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          scrolledUnderElevation: 0,
          systemOverlayStyle: overlayStyle,
          leading: leading,
          title: Text(
            title,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: HomeSurface.primaryText(context),
                  fontWeight: FontWeight.w800,
                ),
          ),
          actions: actions,
        ),
        body: Stack(
          fit: StackFit.expand,
          children: [
            const HomeBackground(),
            SafeArea(child: body),
          ],
        ),
      ),
    );
  }
}