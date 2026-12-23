import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { LinkReviewAcknowledge, LinkReviewList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  LinkReviewAcknowledgeDto,
  LinkReviewQueryDto,
} from '@/modules/link-review/dto.ts';
import { LinkReviewService } from '@/modules/link-review/link-review.service.ts';
import { ProjectParamDto } from '@/modules/project/dto.ts';

/** "바뀜" 배지 묻기 · `확인함`(TR-7 ②) */
@Controller('workspaces/:ws/projects/:projectKey/link-reviews')
@UseGuards(SessionGuard)
export class LinkReviewController {
  private readonly reviews: LinkReviewService;

  constructor(@Inject(LinkReviewService) reviews: LinkReviewService) {
    this.reviews = reviews;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Query() query: LinkReviewQueryDto,
  ): Promise<LinkReviewList> {
    return this.reviews.list(
      session.userId,
      params.ws,
      params.projectKey,
      query,
    );
  }

  @Post('acknowledge')
  @HttpCode(HttpStatus.NO_CONTENT)
  acknowledge(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: LinkReviewAcknowledgeDto,
  ): Promise<void> {
    return this.reviews.acknowledge(
      session.userId,
      params.ws,
      params.projectKey,
      body as LinkReviewAcknowledge,
    );
  }
}
