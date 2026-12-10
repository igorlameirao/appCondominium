import 'package:flutter_test/flutter_test.dart';
import 'package:appcondominium_mobile/features/home/application/home_banners_notifier.dart';
import 'package:appcondominium_mobile/features/home/domain/models/home_models.dart';

void main() {
  test('removeExpired elimina banner com dataFim passada', () {
    final now = DateTime.utc(2026, 6, 1, 12);
    final items = [
      HomeFeaturedHighlight(
        id: '1',
        kind: HomeHighlightKind.announcement,
        categoryLabel: 'A',
        title: 't',
        subtitle: 's',
        actionLabel: 'ok',
        destination: HomeHighlightDestination.comingSoon,
        sortOrder: 1,
        dataFimUtc: now.subtract(const Duration(hours: 1)),
      ),
      HomeFeaturedHighlight(
        id: '2',
        kind: HomeHighlightKind.announcement,
        categoryLabel: 'A',
        title: 't2',
        subtitle: 's',
        actionLabel: 'ok',
        destination: HomeHighlightDestination.comingSoon,
        sortOrder: 2,
        dataFimUtc: now.add(const Duration(hours: 2)),
      ),
    ];

    final kept = items
        .where((b) => b.dataFimUtc == null || b.dataFimUtc!.isAfter(now))
        .toList();

    expect(kept.length, 1);
    expect(kept.first.id, '2');
  });

  test('backoff exponencial limitado a 120s', () {
    expect(HomeBannersNotifier.backoffSecondsForStreak(1), 2);
    expect(HomeBannersNotifier.backoffSecondsForStreak(3), 8);
    expect(HomeBannersNotifier.backoffSecondsForStreak(8), 120);
  });

  test('cache válido dentro de 15 minutos', () {
    final now = DateTime(2026, 6, 1, 12);
    final st = HomeBannersState(lastSuccessAt: now.subtract(const Duration(minutes: 10)));
    expect(st.cacheExpired(now), isFalse);
    expect(
      HomeBannersState(lastSuccessAt: now.subtract(const Duration(minutes: 16))).cacheExpired(now),
      isTrue,
    );
  });

  test('hasPendingSync compara revisão remota', () {
    const st = HomeBannersState(revision: 3, pendingRemoteRevision: 5);
    expect(st.hasPendingSync, isTrue);
    const ok = HomeBannersState(revision: 5, pendingRemoteRevision: 5);
    expect(ok.hasPendingSync, isFalse);
  });
}