/**
 * Câu chữ cố định tiếng Việt mà server trả cho người dùng.
 * Mọi câu ở đây phải tuân theo Hiến pháp Nguyên tắc I: không khẳng định nội dung là an toàn.
 * Câu chữ khớp với specs/001-scam-check-mvp/contracts/app-screens.md.
 */

/** Lời nhắc cảnh giác cố định (FR-013), bắt buộc khi level = no_sign hoặc status = unavailable. */
export const CAUTION_TEXT =
  'Hãy vẫn cẩn thận: không chuyển tiền, không đưa mã OTP hay mật khẩu cho ai, và hỏi người thân hoặc gọi tổng đài chính thức khi chưa chắc chắn.';

/** status = unavailable: lỗi, quá thời gian, AI không đủ tin cậy (FR-015). */
export const UNAVAILABLE_MESSAGE = 'Chưa thể kiểm tra lúc này. Bạn hãy thử lại sau ít phút.';

/** Hết lượt/hết ngân sách và bộ luật không thấy dấu hiệu (data-model.md "Quy tắc kết hợp"). */
export const BASIC_INCONCLUSIVE =
  'Kiểm tra cơ bản chưa thấy dấu hiệu rõ ràng, nhưng chưa thể kết luận. Lượt kiểm tra đầy đủ mới có lúc 0 giờ.';

/** Thông báo cho status = rejected (data-model.md CheckRequest.text). */
export const REJECTED_MESSAGES = {
  empty: 'Bạn hãy dán tin nhắn cần kiểm tra vào ô trên.',
  tooLong: 'Tin quá dài. Bạn hãy chỉ dán phần tin nhắn đáng ngờ (tối đa 5.000 chữ).',
  ocrUnreadable: 'Không đọc được chữ trong ảnh, bạn hãy chụp lại rõ hơn hoặc dán tin nhắn.',
} as const;

/** Câu thay thế khi SafetyGuard chặn một chuỗi (FR-014). */
export const SAFETY_REPLACEMENTS = {
  reason: 'Chưa đủ căn cứ để kết luận về phần này của tin nhắn.',
  action: 'Không chuyển tiền, không đưa mã OTP hay mật khẩu cho ai khi chưa chắc chắn.',
  message: UNAVAILABLE_MESSAGE,
} as const;

/**
 * Câu cố định đã được duyệt, có chứa từ trong danh sách cấm nhưng KHÔNG khẳng định nội dung
 * người dùng là an toàn. Chỉ khớp nguyên câu, nên AI không thể lợi dụng.
 */
export const APPROVED_SENTENCES = {
  /** Chiêu "chuyển tiền sang tài khoản an toàn" (giả danh công an/ngân hàng). */
  safeAccountTrick:
    'Tin nhắn đòi chuyển tiền sang "tài khoản an toàn": đây là chiêu lừa quen thuộc, cơ quan thật không bao giờ yêu cầu như vậy.',
} as const;
