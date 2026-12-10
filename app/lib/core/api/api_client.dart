import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';

import 'models.dart';

/// Lý do không có kết quả. App hiện M5 "Chưa thể kiểm tra" (FR-015), riêng [offline] có câu
/// "Điện thoại đang không có mạng".
enum UnavailableReason {
  /// Không kết nối được mạng/máy chủ.
  offline,

  /// Quá 20 giây.
  timeout,

  /// Máy chủ trả mã khác 200 (gồm 400, 413, 429, 5xx).
  server,

  /// Phản hồi không đúng contract (ví dụ mức lạ): KHÔNG BAO GIỜ coi là `no_sign`.
  invalidResponse,

  /// Người dùng bấm "Huỷ" trên M3.
  cancelled,
}

/// Kết quả một lần gọi API: luôn trả về, không ném lỗi ra ngoài.
sealed class ApiOutcome<T> {
  const ApiOutcome();
}

final class ApiSuccess<T> extends ApiOutcome<T> {
  const ApiSuccess(this.value);
  final T value;
}

final class ApiUnavailable<T> extends ApiOutcome<T> {
  const ApiUnavailable(this.reason);
  final UnavailableReason reason;
}

/// Client gọi backend (research R7):
/// - base URL từ `--dart-define=API_BASE_URL`, header `X-Install-Id`;
/// - thời gian chờ 20 giây, không tự thử lại (người dùng bấm "Thử lại");
/// - không cache phản hồi, không ghi log nội dung (Hiến pháp Nguyên tắc II);
/// - mọi lỗi trả về [ApiUnavailable], không bao giờ suy ra một mức kết quả.
class ApiClient {
  ApiClient({
    required String baseUrl,
    required this._installId,
    HttpClientAdapter? httpClientAdapter,
    this.timeout = defaultTimeout,
  }) : _dio = Dio(
         BaseOptions(
           baseUrl: baseUrl,
           connectTimeout: timeout,
           sendTimeout: timeout,
           receiveTimeout: timeout,
           responseType: ResponseType.json,
           contentType: Headers.jsonContentType,
           headers: <String, Object>{'Cache-Control': 'no-store'},
           // Chỉ 200 là thành công; mã khác đi vào nhánh lỗi.
           validateStatus: (int? status) => status == 200,
         ),
       ) {
    if (httpClientAdapter != null) _dio.httpClientAdapter = httpClientAdapter;
  }

  /// Giá trị của `--dart-define=API_BASE_URL`.
  static const String baseUrlFromEnvironment = String.fromEnvironment(
    'API_BASE_URL',
  );

  static const Duration defaultTimeout = Duration(seconds: 20);

  final Dio _dio;
  final Future<String> Function() _installId;
  final Duration timeout;

  /// `POST /v1/checks`.
  Future<ApiOutcome<CheckResult>> check(
    CheckRequest request, {
    CancelToken? cancelToken,
  }) => _send(
    (Options options, CancelToken token) => _dio.post<Object?>(
      '/v1/checks',
      data: request.toJson(),
      options: options,
      cancelToken: token,
    ),
    CheckResult.fromJson,
    cancelToken,
  );

  /// `GET /v1/quota`.
  Future<ApiOutcome<QuotaInfo>> quota({CancelToken? cancelToken}) => _send(
    (Options options, CancelToken token) =>
        _dio.get<Object?>('/v1/quota', options: options, cancelToken: token),
    QuotaInfo.fromJson,
    cancelToken,
  );

  Future<ApiOutcome<T>> _send<T>(
    Future<Response<Object?>> Function(Options options, CancelToken token) call,
    T Function(Object? json) parse,
    CancelToken? cancelToken,
  ) async {
    final CancelToken token = cancelToken ?? CancelToken();
    bool timedOut = false;
    // Trần tổng 20 giây cho cả yêu cầu, không chỉ từng giai đoạn của dio.
    final Timer timer = Timer(timeout, () {
      timedOut = true;
      token.cancel('timeout');
    });
    try {
      final String installId = await _installId();
      final Response<Object?> response = await call(
        Options(headers: <String, Object>{'X-Install-Id': installId}),
        token,
      );
      return ApiSuccess<T>(parse(response.data));
    } on ApiFormatException {
      return ApiUnavailable<T>(UnavailableReason.invalidResponse);
    } on DioException catch (e) {
      if (timedOut) return ApiUnavailable<T>(UnavailableReason.timeout);
      return ApiUnavailable<T>(_reasonFor(e));
    } on Object {
      // Lỗi bất ngờ khác: vẫn không có kết quả, không đoán mức.
      return ApiUnavailable<T>(UnavailableReason.server);
    } finally {
      timer.cancel();
    }
  }

  static UnavailableReason _reasonFor(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return UnavailableReason.timeout;
      case DioExceptionType.connectionError:
        return UnavailableReason.offline;
      case DioExceptionType.cancel:
        return UnavailableReason.cancelled;
      case DioExceptionType.badResponse:
      case DioExceptionType.badCertificate:
        return UnavailableReason.server;
      case DioExceptionType.unknown:
        return e.error is SocketException
            ? UnavailableReason.offline
            : UnavailableReason.server;
    }
  }

  void close() => _dio.close(force: true);
}
