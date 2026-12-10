# Scam Shield

Ứng dụng điện thoại giúp người Việt, nhất là người lớn tuổi, kiểm tra tin nhắn nghi lừa đảo.

Người dùng dán tin nhắn, chọn ảnh chụp màn hình hoặc chia sẻ nội dung từ ứng dụng khác vào. Ứng
dụng trả về một trong ba mức: **Nguy hiểm**, **Đáng ngờ** hoặc **Chưa thấy dấu hiệu**, kèm lý do dễ
hiểu, việc nên làm và nút đọc to.

> Scam Shield không bao giờ khẳng định một nội dung là an toàn. Mức "Chưa thấy dấu hiệu" luôn đi kèm
> lời nhắc cảnh giác.

**Trạng thái:** đang phát triển Đợt 1. Mới có khung dự án; chưa có tính năng chạy được.

## Nguyên tắc chính

- **Riêng tư:** không đăng nhập; không lưu nội dung người dùng gửi; ảnh chụp màn hình được đọc chữ
  ngay trên điện thoại và không bao giờ rời máy.
- **Dễ dùng cho người lớn tuổi:** chữ to, nút to, mỗi màn hình một việc chính.
- **Đo được:** độ chính xác phát hiện được đo trên bộ mẫu có nhãn. Kết quả sẽ ghi ở
  `docs/danh-gia.md`.
- **Chi phí thấp:** tổng chi phí cloud và AI dưới 200.000đ mỗi tháng.

Chi tiết ở [Hiến pháp dự án](.specify/memory/constitution.md).

## Cấu trúc repo

| Thư mục | Nội dung |
|---|---|
| `app/` | Ứng dụng Flutter (Android trước, giữ biên dịch được trên iOS) |
| `backend/` | API NestJS + TypeScript, đóng gói Docker, chạy trên Cloud Run |
| `eval/` | Bộ mẫu lừa đảo và tin bình thường để đo độ chính xác |
| `docs/` | Tài liệu tiếng Việt: đánh giá, kiến trúc, chính sách riêng tư, triển khai |
| `specs/001-scam-check-mvp/` | Đặc tả, kế hoạch, mô hình dữ liệu, contract và danh sách việc của Đợt 1 |
| `.github/workflows/` | CI: lint, test, quét bí mật, đánh giá |

## Bắt đầu

Xem hướng dẫn chạy và kiểm chứng ở
[specs/001-scam-check-mvp/quickstart.md](specs/001-scam-check-mvp/quickstart.md).

Yêu cầu: Node.js 22 trở lên, Flutter (kênh stable), Docker, Android SDK.

```bash
# Backend
cd backend
cp .env.example .env      # không commit .env
npm ci
npm run start:dev

# App
cd app
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

## Công nghệ

Flutter, NestJS, TypeScript, Redis (Upstash), Google Cloud Run, GitHub Actions. Phân tích bằng mô
hình AI (mặc định Claude Haiku 5.5) đặt sau một interface để đổi được nhà cung cấp.
