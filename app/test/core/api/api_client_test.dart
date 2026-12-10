import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:scam_shield/core/api/api_client.dart';
import 'package:scam_shield/core/api/models.dart';

typedef Responder = Future<ResponseBody> Function(RequestOptions options);

/// Bộ chuyển HTTP giả: không có mạng thật trong test.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.responder);

  final Responder responder;
  final List<RequestOptions> requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final Future<ResponseBody> response = responder(options);
    if (cancelFuture == null) return response;
    return Future.any(<Future<ResponseBody>>[
      response,
      cancelFuture.then<ResponseBody>(
        (_) => throw DioException.requestCancelled(
          requestOptions: options,
          reason: 'cancelled',
        ),
      ),
    ]);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody jsonBody(Object body, {int status = 200}) =>
    ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: <String, List<String>>{
        Headers.contentTypeHeader: <String>[Headers.jsonContentType],
      },
    );

const String installId = '3f2b8c1e-9d4a-4f6b-8a2c-1e5d7f9b0a3c';

Map<String, Object?> quotaJson() => <String, Object?>{
  'fullRemaining': 9,
  'fullLimit': 10,
  'resetsAt': '2026-12-11T00:00:00+07:00',
};

Map<String, Object?> okBody({String level = 'danger'}) => <String, Object?>{
  'status': 'ok',
  'level': level,
  'mode': 'full',
  'reasons': <String>['Tin nhắn đòi mã OTP.'],
  'actions': <String>['Không đưa mã OTP cho ai.'],
  'quota': quotaJson(),
};

ApiClient clientWith(
  FakeAdapter adapter, {
  Duration timeout = ApiClient.defaultTimeout,
}) => ApiClient(
  baseUrl: 'https://api.example.invalid',
  installId: () async => installId,
  httpClientAdapter: adapter,
  timeout: timeout,
);

const CheckRequest request = CheckRequest(
  text: 'Tin nhắn mẫu',
  inputType: InputType.text,
);

void main() {
  test(
    'sends POST /v1/checks with X-Install-Id and JSON body, parses result',
    () async {
      final FakeAdapter adapter = FakeAdapter((_) async => jsonBody(okBody()));
      final ApiOutcome<CheckResult> out = await clientWith(adapter)
          .check(request);

      expect(out, isA<ApiSuccess<CheckResult>>());
      expect((out as ApiSuccess<CheckResult>).value.level, RiskLevel.danger);
      final RequestOptions sent = adapter.requests.single;
      expect(sent.method, 'POST');
      expect(sent.uri.toString(), 'https://api.example.invalid/v1/checks');
      expect(sent.headers['X-Install-Id'], installId);
      expect(sent.headers['Cache-Control'], 'no-store');
      expect(sent.data, <String, Object>{
        'text': 'Tin nhắn mẫu',
        'inputType': 'text',
      });
    },
  );

  test('GET /v1/quota parses QuotaInfo', () async {
    final FakeAdapter adapter = FakeAdapter((_) async => jsonBody(quotaJson()));
    final ApiOutcome<QuotaInfo> out = await clientWith(adapter).quota();
    expect((out as ApiSuccess<QuotaInfo>).value.fullRemaining, 9);
    expect(adapter.requests.single.uri.path, '/v1/quota');
  });

  test('unknown level becomes invalidResponse, never no_sign', () async {
    final FakeAdapter adapter = FakeAdapter(
      (_) async => jsonBody(okBody(level: 'safe')),
    );
    final ApiOutcome<CheckResult> out = await clientWith(adapter)
        .check(request);
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.invalidResponse,
    );
  });

  test('a non-JSON body is invalidResponse', () async {
    final FakeAdapter adapter = FakeAdapter(
      (_) async => ResponseBody.fromString(
        'oops',
        200,
        headers: <String, List<String>>{
          Headers.contentTypeHeader: <String>['text/plain'],
        },
      ),
    );
    final ApiOutcome<CheckResult> out = await clientWith(adapter)
        .check(request);
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.invalidResponse,
    );
  });

  for (final int status in <int>[400, 413, 429, 500, 503]) {
    test('HTTP $status is server unavailable, no retry', () async {
      final FakeAdapter adapter = FakeAdapter(
        (_) async => jsonBody(<String, Object>{'error': 'x'}, status: status),
      );
      final ApiOutcome<CheckResult> out = await clientWith(adapter)
          .check(request);
      expect(
        (out as ApiUnavailable<CheckResult>).reason,
        UnavailableReason.server,
      );
      expect(adapter.requests, hasLength(1));
    });
  }

  test('connection error is offline, no retry', () async {
    final FakeAdapter adapter = FakeAdapter(
      (RequestOptions o) async => throw DioException.connectionError(
        requestOptions: o,
        reason: 'no network',
        error: const SocketException('no network'),
      ),
    );
    final ApiOutcome<CheckResult> out = await clientWith(adapter)
        .check(request);
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.offline,
    );
    expect(adapter.requests, hasLength(1));
  });

  test('a raw SocketException is offline', () async {
    final FakeAdapter adapter = FakeAdapter(
      (_) async => throw const SocketException('no network'),
    );
    final ApiOutcome<CheckResult> out = await clientWith(adapter)
        .check(request);
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.offline,
    );
  });

  test('overall timeout returns timeout', () async {
    final Completer<ResponseBody> never = Completer<ResponseBody>();
    final FakeAdapter adapter = FakeAdapter((_) => never.future);
    final ApiOutcome<CheckResult> out = await clientWith(
      adapter,
      timeout: const Duration(milliseconds: 50),
    ).check(request);
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.timeout,
    );
  });

  test('user cancel returns cancelled', () async {
    final Completer<ResponseBody> never = Completer<ResponseBody>();
    final FakeAdapter adapter = FakeAdapter((_) => never.future);
    final CancelToken token = CancelToken();
    final Future<ApiOutcome<CheckResult>> pending = clientWith(adapter)
        .check(request, cancelToken: token);
    token.cancel();
    final ApiOutcome<CheckResult> out = await pending;
    expect(
      (out as ApiUnavailable<CheckResult>).reason,
      UnavailableReason.cancelled,
    );
  });

  test('default timeout is 20 seconds', () {
    expect(ApiClient.defaultTimeout, const Duration(seconds: 20));
  });
}
