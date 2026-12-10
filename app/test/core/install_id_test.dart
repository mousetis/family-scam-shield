import 'package:flutter_test/flutter_test.dart';
import 'package:scam_shield/core/install_id.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  test('creates a UUID v4 on first use and persists it', () async {
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final String id = await InstallIdService(prefs).getOrCreate();
    expect(InstallIdService.isValid(id), isTrue);
    expect(prefs.getString(InstallIdService.storageKey), id);
  });

  test(
    'returns the same id on later calls and new service instances',
    () async {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      final String first = await InstallIdService(prefs).getOrCreate();
      final String second = await InstallIdService(prefs).getOrCreate();
      expect(second, first);
    },
  );

  test('replaces a stored value that is not a UUID v4', () async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      InstallIdService.storageKey: 'not-a-uuid',
    });
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final String id = await InstallIdService(prefs).getOrCreate();
    expect(id, isNot('not-a-uuid'));
    expect(InstallIdService.isValid(id), isTrue);
  });

  test('isValid accepts only lowercase UUID v4', () {
    expect(
      InstallIdService.isValid('3f2b8c1e-9d4a-4f6b-8a2c-1e5d7f9b0a3c'),
      isTrue,
    );
    // Phiên bản 1, không phải v4.
    expect(
      InstallIdService.isValid('3f2b8c1e-9d4a-1f6b-8a2c-1e5d7f9b0a3c'),
      isFalse,
    );
    expect(InstallIdService.isValid(''), isFalse);
  });
}
