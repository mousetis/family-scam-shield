import { existsSync } from 'node:fs';

// Nạp `.env` khi chạy cục bộ. Phải được import trước AppModule vì cấu hình được kiểm tra ngay
// khi module được dựng. Trên Cloud Run không có file này, biến đến từ Secret Manager.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
