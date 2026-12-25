import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { QaCase, QaCompletion } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  QaCaseParamDto,
  RequestQaCompletionDto,
  ReturnQaCompletionDto,
} from '@/modules/qa-case/dto.ts';
import { QaCompletionService } from '@/modules/qa-case/qa-completion.service.ts';

/** QA 건 완료 조건, 완료 요청, 확인, 되돌리기 */
@Controller('workspaces/:ws/projects/:projectKey/qa-cases/:qaCaseId/completion')
@UseGuards(SessionGuard)
export class QaCompletionController {
  private readonly completion: QaCompletionService;

  constructor(@Inject(QaCompletionService) completion: QaCompletionService) {
    this.completion = completion;
  }

  @Get()
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
  ): Promise<QaCompletion> {
    return this.completion.get(session.userId, params);
  }

  @Post('request')
  request(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
    @Body() body: RequestQaCompletionDto,
  ): Promise<QaCase> {
    return this.completion.request(session.userId, params, body);
  }

  @Post('confirm')
  confirm(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
  ): Promise<QaCase> {
    return this.completion.confirm(session.userId, params);
  }

  @Post('return')
  returnToTest(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
    @Body() body: ReturnQaCompletionDto,
  ): Promise<QaCase> {
    return this.completion.returnToTest(session.userId, params, body);
  }
}
