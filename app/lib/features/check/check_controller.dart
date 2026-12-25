import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/api/models.dart';
import '../../core/providers.dart';

/// Giai đoạn của luồng kiểm tra: M1 → M3 → M4 hoặc M5 (contracts/app-screens.md).
enum CheckPhase { editing, checking, result, unavailable }

/// Lỗi đầu vào phát hiện trên máy, trước khi gửi (data-model.md `CheckRequest.text`).
enum InputProblem { empty, tooLong }

/// Trạng thái chỉ nằm trong bộ nhớ, không bao giờ được lưu (FR-024).
@immutable
class CheckState {
  const CheckState({
    this.text = '',
    this.phase = CheckPhase.editing,
    this.inputProblem,
    this.serverMessage,
    this.result,
    this.unavailableReason,
  });

  final String text;
  final CheckPhase phase;
  final InputProblem? inputProblem;

  /// Thông báo của server khi `status = rejected`.
  final String? serverMessage;

  /// Có ở [CheckPhase.result], và ở [CheckPhase.unavailable] khi server trả `unavailable`.
  final CheckResult? result;

  /// Có ở [CheckPhase.unavailable] khi không nhận được phản hồi (mất mạng, quá giờ...).
  final UnavailableReason? unavailableReason;
}

/// Điều khiển M1/M3/M4/M5. `autoDispose`: rời màn hình là xoá nội dung và kết quả.
class CheckController extends Notifier<CheckState> {
  static const int maxTextLength = 5000;

  CancelToken? _cancelToken;

  /// Tăng mỗi lần gửi/huỷ để bỏ qua phản hồi đến muộn.
  int _request = 0;

  @override
  CheckState build() {
    ref.onDispose(() {
      _request++;
      _cancelToken?.cancel();
    });
    return const CheckState();
  }

  void updateText(String text) {
    if (state.phase != CheckPhase.editing) return;
    state = CheckState(text: text);
  }

  Future<void> submit({InputType inputType = InputType.text}) async {
    final String text = state.text.trim();
    final InputProblem? problem = text.isEmpty
        ? InputProblem.empty
        : text.length > maxTextLength
        ? InputProblem.tooLong
        : null;
    if (problem != null) {
      state = CheckState(text: state.text, inputProblem: problem);
      return;
    }

    final int request = ++_request;
    final CancelToken token = CancelToken();
    _cancelToken = token;
    final String original = state.text;
    state = CheckState(text: original, phase: CheckPhase.checking);

    final ApiOutcome<CheckResult> outcome = await ref
        .read(apiClientProvider)
        .check(
          CheckRequest(text: text, inputType: inputType),
          cancelToken: token,
        );
    if (request != _request) return;
    _cancelToken = null;

    state = switch (outcome) {
      ApiSuccess<CheckResult>(value: final CheckResult r) => switch (r.status) {
        CheckStatus.ok => CheckState(
          text: original,
          phase: CheckPhase.result,
          result: r,
        ),
        CheckStatus.unavailable => CheckState(
          text: original,
          phase: CheckPhase.unavailable,
          result: r,
        ),
        CheckStatus.rejected => CheckState(
          text: original,
          serverMessage: r.message,
        ),
      },
      ApiUnavailable<CheckResult>(reason: UnavailableReason.cancelled) =>
        CheckState(text: original),
      ApiUnavailable<CheckResult>(reason: final UnavailableReason reason) =>
        CheckState(
          text: original,
          phase: CheckPhase.unavailable,
          unavailableReason: reason,
        ),
    };
  }

  /// Nút "Huỷ" trên M3: quay về M1, giữ chữ đã dán.
  void cancel() {
    if (state.phase != CheckPhase.checking) return;
    _request++;
    _cancelToken?.cancel();
    _cancelToken = null;
    state = CheckState(text: state.text);
  }

  /// Nút "Thử lại" trên M5.
  Future<void> retry() {
    state = CheckState(text: state.text);
    return submit();
  }

  /// "Kiểm tra tin khác" hoặc rời màn hình kết quả: xoá nội dung và kết quả.
  void reset() {
    _request++;
    _cancelToken?.cancel();
    _cancelToken = null;
    state = const CheckState();
  }
}

final NotifierProvider<CheckController, CheckState> checkControllerProvider =
    NotifierProvider.autoDispose<CheckController, CheckState>(
      CheckController.new,
    );
