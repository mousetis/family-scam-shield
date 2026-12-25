import { BadRequestException, Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { CheckResult } from '../common/types';
import { checkRequestSchema, INSTALL_ID_PATTERN } from './check.dto';
import { CheckService } from './check.service';

/**
 * POST /v1/checks. Luôn trả 200 với `status` nghiệp vụ; chỉ yêu cầu sai định dạng mới là 400.
 * Thông báo lỗi cố định, không bao giờ chứa nội dung người dùng gửi lên.
 */
@Controller('v1/checks')
export class CheckController {
  constructor(private readonly checks: CheckService) {}

  @Post()
  @HttpCode(200)
  async create(
    @Body() body: unknown,
    @Headers('x-install-id') installId: string | undefined,
  ): Promise<CheckResult> {
    if (typeof installId !== 'string' || !INSTALL_ID_PATTERN.test(installId)) {
      throw new BadRequestException('Invalid X-Install-Id');
    }
    const parsed = checkRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid request body');
    return this.checks.check({ ...parsed.data, installId: installId.toLowerCase() });
  }
}
