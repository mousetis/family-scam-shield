# Scam Shield API (backend)

API NestJS + TypeScript cho Scam Shield. Xem [README gốc](../README.md) và
[quickstart](../specs/001-scam-check-mvp/quickstart.md).

## Lệnh thường dùng

| Lệnh | Việc |
|---|---|
| `npm ci` | Cài phụ thuộc |
| `npm run start:dev` | Chạy cục bộ, tự nạp lại khi sửa mã |
| `npm run lint` | Kiểm tra ESLint + Prettier |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm test` | Test đơn vị và test hợp đồng (không cần mạng, không tốn tiền AI) |
| `npm run test:e2e` | Test đầu-cuối với AI giả lập |
| `npm run eval` | Chạy bộ đánh giá độ chính xác (có ở Phase 6) |
| `docker compose up -d redis` | Chạy Redis cục bộ |

Cấu hình qua biến môi trường, xem `.env.example`. Không commit `.env`.
