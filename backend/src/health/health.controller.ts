import { Controller, Get } from '@nestjs/common';

/**
 * Kiểm tra sống cho Cloud Run (contracts/checks-api.openapi.yaml `/healthz`).
 * Cố ý không gọi AI hay Redis: lỗi của dịch vụ ngoài không được làm máy chủ bị khởi động lại.
 */
@Controller()
export class HealthController {
  @Get('healthz')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
