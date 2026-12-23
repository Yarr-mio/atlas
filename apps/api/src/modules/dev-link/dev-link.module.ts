import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DevDocModule } from '@/modules/dev-doc/dev-doc.module.ts';
import { DevAssigneeService } from '@/modules/dev-link/dev-assignee.service.ts';
import { DevLinkController } from '@/modules/dev-link/dev-link.controller.ts';
import { DevLinkService } from '@/modules/dev-link/dev-link.service.ts';
import { PlanningLinkController } from '@/modules/dev-link/planning-link.controller.ts';
import { PlanningLinkService } from '@/modules/dev-link/planning-link.service.ts';
import { PlanningSuggestionService } from '@/modules/dev-link/planning-suggestion.service.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';

/** 기획 항목 ↔ 개발 문서 연결과 개발 담당(W12-01, CD-3 ~ CD-6) */
@Module({
  imports: [AuthModule, DevDocModule, DocumentModule],
  controllers: [DevLinkController, PlanningLinkController],
  providers: [
    DevLinkService,
    DevAssigneeService,
    PlanningLinkService,
    PlanningSuggestionService,
  ],
  exports: [PlanningSuggestionService],
})
export class DevLinkModule {}
