import 'dart:async';

import 'package:dio/dio.dart';
import 'package:scam_shield/core/api/api_client.dart';
import 'package:scam_shield/core/api/models.dart';

/// ApiClient giả cho test: không có mạng; mỗi lần gọi trả kết quả do test quy định.
class FakeApiClient extends ApiClient {
  FakeApiClient()
    : super(baseUrl: 'http://fake.invalid', installId: () async => installId);

  static const String installId = '3f2b8c1e-9d4a-4f6b-8a2c-1e5d7f9b0a3c';

  final List<CheckRequest> requests = <CheckRequest>[];

  /// Kết quả của lần gọi kế tiếp. Mặc định trả `danger`.
  ApiOutcome<CheckResult> Function() next = () =>
      ApiSuccess<CheckResult>(okResult(RiskLevel.danger));

  /// Đặt [hold] để giữ yêu cầu đang chạy (kiểm tra màn hình M3 và nút "Huỷ").
  Completer<void>? hold;

  @override
  Future<ApiOutcome<CheckResult>> check(
    CheckRequest request, {
    CancelToken? cancelToken,
  }) async {
    requests.add(request);
    final Completer<void>? gate = hold;
    if (gate != null) {
      await Future.any(<Future<void>>[
        gate.future,
        if (cancelToken != null) cancelToken.whenCancel,
      ]);
      if (cancelToken?.isCancelled ?? false) {
        return const ApiUnavailable<CheckResult>(UnavailableReason.cancelled);
      }
    }
    return next();
  }
}

QuotaInfo quota({int remaining = 9}) => QuotaInfo(
  fullRemaining: remaining,
  fullLimit: 10,
  resetsAt: DateTime.parse('2026-12-26T00:00:00+07:00'),
);

const String cautionText =
    'Hãy vẫn cẩn thận: không chuyển tiền, không đưa mã OTP hay mật khẩu cho ai, '
    'và hỏi người thân hoặc gọi tổng đài chính thức khi chưa chắc chắn.';

CheckResult okResult(RiskLevel level, {CheckMode mode = CheckMode.full}) =>
    CheckResult(
      status: CheckStatus.ok,
      level: level,
      mode: mode,
      reasons: <String>['Lý do thứ nhất.', 'Lý do thứ hai.'],
      actions: <String>['Không chuyển tiền.'],
      caution: level == RiskLevel.noSign ? cautionText : null,
      quota: quota(),
    );

CheckResult unavailableResult({String? message, int remaining = 9}) =>
    CheckResult(
      status: CheckStatus.unavailable,
      caution: cautionText,
      message:
          message ?? 'Chưa thể kiểm tra lúc này. Bạn hãy thử lại sau ít phút.',
      quota: quota(remaining: remaining),
    );

CheckResult rejectedResult(String message) =>
    CheckResult(status: CheckStatus.rejected, message: message, quota: quota());
