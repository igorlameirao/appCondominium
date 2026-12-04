class PagedResult<T> {
  const PagedResult({
    required this.items,
    required this.totalCount,
    required this.page,
    required this.pageSize,
  });

  final List<T> items;
  final int totalCount;
  final int page;
  final int pageSize;

  int get totalPages => pageSize > 0 ? (totalCount / pageSize).ceil() : 0;

  bool get hasPreviousPage => page > 1;

  bool get hasNextPage => page < totalPages;

  factory PagedResult.fromJson(
    Map<String, dynamic> json,
    T Function(Map<String, dynamic>) mapItem,
  ) {
    final raw = json['items'] as List<dynamic>? ?? const [];
    return PagedResult(
      items: raw.whereType<Map<String, dynamic>>().map(mapItem).toList(),
      totalCount: (json['totalCount'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      pageSize: (json['pageSize'] as num?)?.toInt() ?? 20,
    );
  }
}