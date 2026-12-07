// Referência técnica MDATEC — pesquisa híbrida remota + local (Flutter/Dart).
// Origem: AppCondominium (homologação v1.0.4, com ressalvas).
// Sem domínio de negócio. Adaptar ao projeto; manter paridade com a variante Angular.

enum HybridRemoteSearchDecision { clear, local, remote }

class HybridRemoteSearchLoadedBatch<T> {
  const HybridRemoteSearchLoadedBatch({
    required this.query,
    required this.items,
    required this.totalCount,
  });

  final String query;
  final List<T> items;
  final int totalCount;
}

String normalizeHybridSearchText(String value) {
  final lower = value.toLowerCase().trim();
  const withDiacritics = 'áàâãäéèêëíìîïóòôõöúùûüçñ';
  const without = 'aaaaaeeeeiiiiooooouuuucn';
  final buffer = StringBuffer();
  for (final rune in lower.runes) {
    final ch = String.fromCharCode(rune);
    final idx = withDiacritics.indexOf(ch);
    buffer.write(idx >= 0 ? without[idx] : ch);
  }
  return buffer.toString();
}

bool hybridSearchTextMatches(String candidate, String query) {
  final q = normalizeHybridSearchText(query);
  if (q.isEmpty) return true;
  return normalizeHybridSearchText(candidate).contains(q);
}

bool isHybridRemoteBatchComplete(int itemCount, int totalCount) {
  if (totalCount < 0) return true;
  return itemCount >= totalCount;
}

bool isQueryWithinHybridLoadedScope(String currentQuery, String loadedQuery) {
  final cur = normalizeHybridSearchText(currentQuery);
  final loaded = normalizeHybridSearchText(loadedQuery);
  if (cur.isEmpty || loaded.isEmpty) return false;
  return cur.startsWith(loaded) || loaded.startsWith(cur);
}

HybridRemoteSearchDecision decideHybridRemoteSearch({
  required String query,
  required int minLength,
  HybridRemoteSearchLoadedBatch<dynamic>? loaded,
}) {
  final q = query.trim();
  if (q.length < (minLength < 0 ? 0 : minLength)) {
    return HybridRemoteSearchDecision.clear;
  }
  if (loaded == null) {
    return HybridRemoteSearchDecision.remote;
  }
  if (!isQueryWithinHybridLoadedScope(q, loaded.query)) {
    return HybridRemoteSearchDecision.remote;
  }
  final complete = isHybridRemoteBatchComplete(loaded.items.length, loaded.totalCount);
  if (!complete) {
    if (normalizeHybridSearchText(q) == normalizeHybridSearchText(loaded.query)) {
      return HybridRemoteSearchDecision.local;
    }
    return HybridRemoteSearchDecision.remote;
  }
  return HybridRemoteSearchDecision.local;
}

List<T> filterHybridRemoteItems<T>(
  List<T> items,
  String query,
  String Function(T item) getSearchText,
) {
  final q = query.trim();
  if (q.isEmpty) return List<T>.from(items);
  return items.where((item) => hybridSearchTextMatches(getSearchText(item), q)).toList();
}

class HybridRemoteSearchSession<T> {
  HybridRemoteSearchLoadedBatch<T>? _loaded;
  Object? _contextKey;
  String? _pendingRemoteQuery;
  int _seq = 0;

  int get remoteSeq => _seq;

  HybridRemoteSearchLoadedBatch<T>? get loaded => _loaded;

  void setContext(Object? key) {
    if (key == _contextKey) return;
    _contextKey = key;
    reset();
  }

  void reset() {
    _loaded = null;
    _pendingRemoteQuery = null;
    _seq++;
  }

  HybridRemoteSearchDecision decide(String query, int minLength) {
    return decideHybridRemoteSearch(query: query, minLength: minLength, loaded: _loaded);
  }

  void cancelPendingRemote() {
    _pendingRemoteQuery = null;
    _seq++;
  }

  int beginRemote(String query) {
    _pendingRemoteQuery = query.trim();
    _seq++;
    return _seq;
  }

  bool acceptRemote(int seq, String query, List<T> items, int totalCount) {
    if (seq != _seq) return false;
    final q = query.trim();
    final pending = _pendingRemoteQuery;
    if (pending != null &&
        normalizeHybridSearchText(pending) != normalizeHybridSearchText(q)) {
      return false;
    }
    _loaded = HybridRemoteSearchLoadedBatch<T>(
      query: q,
      items: List<T>.from(items),
      totalCount: totalCount,
    );
    _pendingRemoteQuery = null;
    return true;
  }

  /// Termo idêntico ao remoto: lote integral; senão, refino local equivalente.
  List<T> filterLoaded(String query, String Function(T item) getSearchText) {
    final loaded = _loaded;
    if (loaded == null) return const [];
    if (normalizeHybridSearchText(query) ==
        normalizeHybridSearchText(loaded.query)) {
      return List<T>.from(loaded.items);
    }
    return filterHybridRemoteItems(loaded.items, query, getSearchText);
  }
}
