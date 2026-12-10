import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

/// Mã cài đặt ẩn danh (data-model.md `CheckRequest.installId`, research R7).
///
/// UUID v4 sinh ở lần mở đầu và lưu bằng `shared_preferences`. Mất khi cài lại app, đúng với
/// phần làm rõ của spec. Không phải bí mật và không gắn với danh tính người dùng.
class InstallIdService {
  InstallIdService(this._prefs, {Uuid? uuid}) : _uuid = uuid ?? const Uuid();

  static const String storageKey = 'install_id';

  static final RegExp _uuidV4 = RegExp(
    r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
  );

  final SharedPreferences _prefs;
  final Uuid _uuid;

  static bool isValid(String value) => _uuidV4.hasMatch(value);

  /// Trả mã đã lưu; chưa có hoặc sai định dạng thì sinh mã mới và lưu lại.
  Future<String> getOrCreate() async {
    final String? stored = _prefs.getString(storageKey);
    if (stored != null && isValid(stored)) return stored;
    final String id = _uuid.v4();
    await _prefs.setString(storageKey, id);
    return id;
  }
}
