/// Model ánh xạ JSON theo contracts/checks-api.openapi.yaml và data-model.md.
///
/// Nguyên tắc: giá trị lạ hoặc phản hồi thiếu trường bắt buộc là LỖI ([ApiFormatException]),
/// không bao giờ được hiểu thành `no_sign` (Hiến pháp Nguyên tắc I).
library;

/// Phản hồi không đúng contract.
class ApiFormatException implements Exception {
  const ApiFormatException(this.field);

  /// Tên trường sai; không chứa giá trị (có thể là nội dung người dùng).
  final String field;

  @override
  String toString() => 'ApiFormatException(field: $field)';
}

enum RiskLevel {
  danger('danger'),
  suspicious('suspicious'),
  noSign('no_sign');

  const RiskLevel(this.wire);
  final String wire;
}

enum CheckStatus {
  ok('ok'),
  unavailable('unavailable'),
  rejected('rejected');

  const CheckStatus(this.wire);
  final String wire;
}

enum CheckMode {
  full('full'),
  basic('basic');

  const CheckMode(this.wire);
  final String wire;
}

enum InputType {
  text('text'),
  imageOcr('image_ocr');

  const InputType(this.wire);
  final String wire;
}

T _enumFromWire<T extends Enum>(
  List<T> values,
  String Function(T) wireOf,
  Object? raw,
  String field,
) {
  for (final T value in values) {
    if (wireOf(value) == raw) return value;
  }
  throw ApiFormatException(field);
}

T? _optionalEnum<T extends Enum>(
  List<T> values,
  String Function(T) wireOf,
  Object? raw,
  String field,
) => raw == null ? null : _enumFromWire(values, wireOf, raw, field);

String? _optionalString(Object? raw, String field) {
  if (raw == null) return null;
  if (raw is String) return raw;
  throw ApiFormatException(field);
}

List<String> _stringList(Object? raw, String field) {
  if (raw == null) return const <String>[];
  if (raw is! List<Object?>) throw ApiFormatException(field);
  return <String>[
    for (final Object? item in raw)
      if (item is String) item else throw ApiFormatException(field),
  ];
}

int _int(Object? raw, String field) {
  if (raw is int && raw >= 0) return raw;
  throw ApiFormatException(field);
}

Map<String, Object?> _object(Object? raw, String field) {
  if (raw is Map<String, Object?>) return raw;
  throw ApiFormatException(field);
}

/// data-model.md `QuotaInfo`.
class QuotaInfo {
  const QuotaInfo({
    required this.fullRemaining,
    required this.fullLimit,
    required this.resetsAt,
  });

  factory QuotaInfo.fromJson(Object? json) {
    final Map<String, Object?> map = _object(json, 'quota');
    final Object? resetsAt = map['resetsAt'];
    final DateTime? parsed = resetsAt is String
        ? DateTime.tryParse(resetsAt)
        : null;
    if (parsed == null) throw const ApiFormatException('quota.resetsAt');
    return QuotaInfo(
      fullRemaining: _int(map['fullRemaining'], 'quota.fullRemaining'),
      fullLimit: _int(map['fullLimit'], 'quota.fullLimit'),
      resetsAt: parsed,
    );
  }

  /// Số lượt đầy đủ còn lại hôm nay.
  final int fullRemaining;
  final int fullLimit;

  /// 00:00 ngày kế tiếp giờ Việt Nam.
  final DateTime resetsAt;
}

/// data-model.md `CheckRequest`; `installId` gửi qua header `X-Install-Id`.
class CheckRequest {
  const CheckRequest({required this.text, required this.inputType});

  final String text;
  final InputType inputType;

  Map<String, Object> toJson() => <String, Object>{
    'text': text,
    'inputType': inputType.wire,
  };
}

/// data-model.md `CheckResult`.
class CheckResult {
  const CheckResult({
    required this.status,
    required this.quota,
    this.level,
    this.mode,
    this.reasons = const <String>[],
    this.actions = const <String>[],
    this.caution,
    this.message,
  });

  /// Kiểm tra đủ các ràng buộc của contract; vi phạm thì ném [ApiFormatException].
  factory CheckResult.fromJson(Object? json) {
    final Map<String, Object?> map = _object(json, 'body');
    final CheckStatus status = _enumFromWire(
      CheckStatus.values,
      (CheckStatus s) => s.wire,
      map['status'],
      'status',
    );
    final CheckResult result = CheckResult(
      status: status,
      quota: QuotaInfo.fromJson(map['quota']),
      level: _optionalEnum(
        RiskLevel.values,
        (RiskLevel l) => l.wire,
        map['level'],
        'level',
      ),
      mode: _optionalEnum(
        CheckMode.values,
        (CheckMode m) => m.wire,
        map['mode'],
        'mode',
      ),
      reasons: _stringList(map['reasons'], 'reasons'),
      actions: _stringList(map['actions'], 'actions'),
      caution: _optionalString(map['caution'], 'caution'),
      message: _optionalString(map['message'], 'message'),
    );
    result._validate();
    return result;
  }

  final CheckStatus status;

  /// Chỉ có khi [status] là [CheckStatus.ok].
  final RiskLevel? level;

  /// Chỉ có khi [status] là [CheckStatus.ok].
  final CheckMode? mode;

  /// 1–3 lý do, đã qua bộ lọc an toàn của server.
  final List<String> reasons;

  /// 1–3 việc nên làm.
  final List<String> actions;

  /// Lời nhắc cảnh giác; bắt buộc khi `no_sign` hoặc `unavailable`.
  final String? caution;

  /// Có khi [status] là `rejected` hoặc `unavailable`.
  final String? message;

  final QuotaInfo quota;

  void _validate() {
    bool between1And3(List<String> list) => list.isNotEmpty && list.length <= 3;

    if (status == CheckStatus.ok) {
      if (level == null) throw const ApiFormatException('level');
      if (mode == null) throw const ApiFormatException('mode');
      if (!between1And3(reasons)) throw const ApiFormatException('reasons');
      if (!between1And3(actions)) throw const ApiFormatException('actions');
      // Chế độ cơ bản không bao giờ được trả no_sign (data-model.md).
      if (mode == CheckMode.basic && level == RiskLevel.noSign) {
        throw const ApiFormatException('level');
      }
    } else if (level != null) {
      // Mức chỉ có khi status = ok.
      throw const ApiFormatException('level');
    }
    if (level == RiskLevel.noSign && caution == null) {
      throw const ApiFormatException('caution');
    }
    if (status == CheckStatus.unavailable && caution == null) {
      throw const ApiFormatException('caution');
    }
  }
}
