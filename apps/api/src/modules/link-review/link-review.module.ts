import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { LinkReviewController } from '@/modules/link-review/link-review.controller.ts';
import { LinkReviewService } from '@/modules/link-review/link-review.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** "바뀜" 배지(TR-7 ②). 확인값은 투영본 link에 쓴다 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [LinkReviewController],
  providers: [LinkReviewService],
  exports: [LinkReviewService],
})
export class LinkReviewModule {}
