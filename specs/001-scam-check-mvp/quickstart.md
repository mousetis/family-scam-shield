# Quickstart: Kiểm chứng Đợt 1 chạy đúng

Hướng dẫn chạy và kiểm chứng tính năng từ đầu đến cuối. Chi tiết API xem
[contracts/checks-api.openapi.yaml](contracts/checks-api.openapi.yaml), giao diện xem
[contracts/app-screens.md](contracts/app-screens.md), dữ liệu xem [data-model.md](data-model.md).

## Yêu cầu

- Node.js 22 LTS, Docker, Flutter (kênh stable), Android SDK và máy ảo Android (API 34), gitleaks.
- Khoá API của nhà cung cấp AI. Chỉ cần cho chế độ `full` và đánh giá `full`; mọi test khác chạy
  không cần khoá.

## 1. Backend chạy cục bộ

```bash
cd backend
cp .env.example .env            # điền ANTHROPIC_API_KEY nếu muốn gọi AI thật; .env KHÔNG được commit
docker compose up -d redis      # Redis cục bộ thay cho Upstash
npm ci
npm run start:dev               # mặc định AI_PROVIDER=fake nếu không có khoá
```

Kiểm chứng:

| Lệnh | Kết quả mong đợi |
|---|---|
| `curl localhost:3000/healthz` | `200` |
| `POST /v1/checks` với một tin giả danh ngân hàng đòi OTP và header `X-Install-Id` hợp lệ | `status=ok`, `level=danger`, 1–3 `reasons`, 1–3 `actions` |
| `POST /v1/checks` với tin "Tối nay về ăn cơm nhé con" | `level=no_sign` và có `caution`; không có chữ "an toàn" |
| `POST /v1/checks` với `text` rỗng | `status=rejected`, `fullRemaining` không đổi |
| Gọi 11 lần với cùng `X-Install-Id` (`QUOTA_DAILY_FULL=10`) | Lần 11 với **tin lừa đảo**: `status=ok`, `mode=basic`, `fullRemaining=0`. Lần 11 với **tin bình thường**: `status=unavailable` |
| Đặt `BUDGET_DAILY_MICRO_USD=0` rồi gọi | Không yêu cầu nào gọi AI: tin có dấu hiệu → `mode=basic`; tin không có dấu hiệu → `status=unavailable` |
| Đặt `AI_PROVIDER=fake` và `FAKE_MODE=timeout` rồi gửi tin bình thường | `status=unavailable`, có `caution`, lượt không bị trừ |

## 2. Test tự động (không cần mạng, không tốn tiền)

```bash
cd backend && npm run lint && npm run typecheck && npm test && npm run test:e2e
cd app && flutter analyze && flutter test
gitleaks detect --no-banner     # ở thư mục gốc
```

Mong đợi: tất cả đều xanh. Các test bắt buộc theo Hiến pháp Nguyên tắc IV:

- Bộ lọc khẳng định an toàn (FR-014).
- Ánh xạ và kết hợp mức kết quả (data-model, quy tắc kết hợp).
- Hạn mức lượt và ngân sách chung (FR-027–029).
- Không lưu nội dung (SC-006).
- Bộ test hợp đồng cho adapter AI (contracts/ai-provider.md).

## 3. Đánh giá độ chính xác

```bash
cd backend
npm run eval -- --mode basic                 # miễn phí, chạy trong mọi PR
npm run eval -- --mode full --provider anthropic   # tốn ≈ 1.500đ, cần khoá
npm run eval -- --mode full --provider gemini      # để so sánh nhà cung cấp (research R1)
```

Mong đợi: in bảng chỉ số (tổng và theo loại), ghi `eval/results/latest.json` và cập nhật
`docs/danh-gia.md`. Cổng phát hành: chế độ `full` đạt phát hiện đúng ≥ 90% và báo nhầm ≤ 5%.

## 4. App trên máy ảo Android

```bash
cd app
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

Kiểm chứng thủ công theo kịch bản trong spec:

1. **US1:** dán tin lừa đảo, bấm "Kiểm tra", thấy "NGUY HIỂM" kèm lý do và việc nên làm. Bấm "Đọc to"
   thì nghe tiếng Việt. Bấm "Kiểm tra tin khác" thì ô nhập trống.
2. **US2:** chọn ảnh chụp màn hình mẫu trong `eval/dataset/v1/images/`, thấy chữ đọc được rồi có kết
   quả. Bật chế độ máy bay khi đọc ảnh: vẫn đọc được chữ, chứng tỏ ảnh xử lý trên máy.
3. **US3:** từ app Tin nhắn, chia sẻ một đoạn chữ vào Scam Shield: chữ được điền sẵn, chưa tự kiểm tra.
4. **US4:** dùng hết 10 lượt, thấy dòng "Hết lượt…" và vẫn nhận kết quả có nhãn "Kết quả kiểm tra cơ bản".
5. **Cỡ chữ lớn nhất** trong Cài đặt Android: không màn hình nào bị cắt chữ hay che nút.

## 5. Triển khai thử (Cloud Run)

```bash
docker build -t scam-shield-api backend/
# đẩy ảnh lên Artifact Registry và triển khai Cloud Run asia-southeast1, min=0, max=2;
# khoá API lấy từ Secret Manager, không truyền qua dòng lệnh.
```

Sau khi triển khai, kiểm chứng:

- Gọi `/healthz` thành công.
- Đã bật cảnh báo ngân sách 50/80/100% trên Google Cloud và trên bảng điều khiển của nhà cung cấp AI.
- Gửi một chuỗi đánh dấu rồi tìm trong Cloud Logging: không thấy chuỗi đó (SC-006).
