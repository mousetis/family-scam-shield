# Contract: Màn hình và câu chữ của app (Đợt 1)

Contract giao diện cho người dùng: các màn hình, hành động chính và câu chữ cố định. Widget test
kiểm tra theo file này. Mọi câu chữ phải theo Hiến pháp Nguyên tắc I và III.

## Quy chuẩn chung

- Chữ nội dung ≥ 20sp (trên mức tối thiểu 18 của Hiến pháp), tiêu đề và mức kết quả ≥ 28sp, vùng bấm
  ≥ 56×56dp, tương phản ≥ 4.5:1. Dùng được ở cỡ chữ hệ thống ×2.0.
- Mỗi màn hình có **một nút chính** to, rộng hết màn hình.
- Không dùng chữ "an toàn" ở bất kỳ đâu trong app (test quét toàn bộ chuỗi trong
  `lib/l10n/vi.arb`).

## M0. Thông báo riêng tư (chỉ lần mở đầu, FR-025)

> Tin nhắn bạn gửi sẽ được chuyển đến máy chủ để phân tích. Scam Shield không lưu tin nhắn của bạn;
> công ty cung cấp AI có thể giữ tạm tối đa {N} ngày để chống lạm dụng và không dùng để huấn luyện
> AI. Ảnh chụp màn hình không bao giờ rời khỏi điện thoại của bạn.

- `{N}` lấy từ cấu hình theo nhà cung cấp đang dùng (Anthropic: 30, Gemini: 55). Nếu có chế độ không
  lưu dữ liệu (ZDR), đổi câu giữa thành "…công ty cung cấp AI cũng không lưu lại".

- Nút chính: **"Tôi hiểu"**. Liên kết phụ: "Xem chính sách riêng tư".

## M1. Màn hình chính

- Tiêu đề: "Kiểm tra tin nhắn lạ".
- Ô nhập lớn (≥ 5 dòng), gợi ý trong ô: "Dán tin nhắn cần kiểm tra vào đây".
- Nút chính: **"Kiểm tra"**. Nút phụ (to, viền): **"Chọn ảnh chụp màn hình"**.
- Dòng trạng thái lượt: "Hôm nay còn {n} lượt kiểm tra đầy đủ". Khi `n = 0`: "Hết lượt kiểm tra đầy
  đủ hôm nay. Bạn vẫn kiểm tra cơ bản được. Lượt mới có lúc 0 giờ."
- Ô nhập trống mà bấm "Kiểm tra" → "Bạn hãy dán tin nhắn cần kiểm tra vào ô trên".
- Quá 5.000 ký tự → "Tin quá dài. Bạn hãy chỉ dán phần tin nhắn đáng ngờ (tối đa 5.000 chữ)."

## M2. Xem chữ đọc từ ảnh (FR-002a)

- Ảnh thu nhỏ và phần chữ đọc được (chỉ xem, không bắt buộc sửa).
- Nút chính: **"Kiểm tra"**. Nút phụ: "Chọn ảnh khác".
- Đọc được dưới 10 ký tự → "Không đọc được chữ trong ảnh, bạn hãy chụp lại rõ hơn hoặc dán tin nhắn".

## M3. Đang kiểm tra

- Vòng xoay và dòng "Đang kiểm tra, bạn chờ một chút…". Nút "Huỷ".

## M4. Kết quả

| Mức | Chữ lớn | Biểu tượng | Màu nền |
|---|---|---|---|
| `danger` | **NGUY HIỂM** | Biển cảnh báo ⛔ | Đỏ đậm, chữ trắng |
| `suspicious` | **ĐÁNG NGỜ** | Tam giác ⚠️ | Cam/vàng đậm, chữ đen |
| `no_sign` | **CHƯA THẤY DẤU HIỆU** | Kính lúp 🔍 (không dùng dấu tích hay khiên) | Xám xanh, chữ đen |

- Nếu `mode = basic`, thêm nhãn: "Kết quả kiểm tra cơ bản".
- Mục "Vì sao?" liệt kê `reasons`. Mục "Bạn nên làm gì?" liệt kê `actions`.
- Khi `no_sign`, luôn có hộp `caution`: "Hãy vẫn cẩn thận: không chuyển tiền, không đưa mã OTP hay
  mật khẩu cho ai, và hỏi người thân hoặc gọi tổng đài chính thức khi chưa chắc chắn."
- Nút **"Đọc to"** (FR-017), bấm lần nữa thì "Dừng đọc". Nút chính: **"Kiểm tra tin khác"**.
- Rời màn hình thì xoá nội dung và kết quả khỏi bộ nhớ.

## M5. Chưa thể kiểm tra (FR-015)

- Chữ lớn: **CHƯA THỂ KIỂM TRA LÚC NÀY**. Không hiện bất kỳ mức nào.
- Hộp `caution` như ở M4. Nút chính: **"Thử lại"**.
- Mất mạng: "Điện thoại đang không có mạng. Bạn hãy kết nối mạng rồi thử lại."
- Khi hết lượt và kiểm tra cơ bản không thấy gì: "Kiểm tra cơ bản chưa thấy dấu hiệu rõ ràng, nhưng
  chưa thể kết luận. Lượt kiểm tra đầy đủ mới có lúc 0 giờ." Không hiện nút "Thử lại".

## M6. Nội dung chia sẻ vào (FR-003)

- Mở M1 với chữ đã điền sẵn, hoặc M2 với ảnh. **Không** tự động kiểm tra.
- Loại không hỗ trợ: "Ứng dụng chỉ kiểm tra được một đoạn chữ hoặc một ảnh."
