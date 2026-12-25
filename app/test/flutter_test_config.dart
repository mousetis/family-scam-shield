import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

/// Áp dụng cho mọi test: một lần bấm trượt (nút bị che hoặc nằm ngoài màn hình) là lỗi, để test
/// không âm thầm kiểm tra sai màn hình.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  WidgetController.hitTestWarningShouldBeFatal = true;
  await testMain();
}
