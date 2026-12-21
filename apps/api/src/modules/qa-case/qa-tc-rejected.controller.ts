import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UploadQaTcRejectedChangeInput } from '@polaris/schema';
import type { IncomingMessage } from 'node:http';
import { createZodDto } from '@/common/validation/zod-dto.ts';
import { SessionGuard } from '@/modules/auth/session.guard.ts';
import { QaTcCollabAccess } from '@/modules/qa-case/qa-tc-collab-access.ts';
import { QaTcRejectedChanges } from '@/modules/qa-case/qa-tc-rejected.ts';
import { z } from 'zod';

class QaTcRejectedParamDto extends createZodDto(
  z.object({ qaCaseId: z.uuid() }),
) {}

class UploadQaTcRejectedChangeDto extends createZodDto(
  UploadQaTcRejectedChangeInput,
) {}

/** 클라이언트가 보관한 거절 대상 로컬 상태의 분리 업로드 */
@Controller('qa-cases/:qaCaseId/tc-rejected-changes')
@UseGuards(SessionGuard)
export class QaTcRejectedController {
  private readonly access: QaTcCollabAccess;
  private readonly rejected: QaTcRejectedChanges;

  constructor(
    @Inject(QaTcCollabAccess) access: QaTcCollabAccess,
    @Inject(QaTcRejectedChanges) rejected: QaTcRejectedChanges,
  ) {
    this.access = access;
    this.rejected = rejected;
  }

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async upload(
    @Param() params: QaTcRejectedParamDto,
    @Req() request: IncomingMessage,
    @Body() body: UploadQaTcRejectedChangeDto,
  ): Promise<void> {
    const context = await this.access.connect(
      request.headers.cookie ?? null,
      params.qaCaseId,
    );
    await this.rejected.upload(
      { workspaceId: context.workspaceId, qaCaseId: params.qaCaseId },
      new Uint8Array(Buffer.from(body.state, 'base64')),
    );
  }
}
