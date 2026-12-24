import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ContractTargetService } from '@/modules/link-target/contract-target.service.ts';
import { LinkQueryService } from '@/modules/link-target/link-query.service.ts';
import { LinkTargetController } from '@/modules/link-target/link-target.controller.ts';
import { LinkTargetService } from '@/modules/link-target/link-target.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 문서 간 연결 대상 조회(W08-01). 원본은 출발 문서 Y.Doc이라 쓰기는 없다(ADR-003) */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [LinkTargetController],
  providers: [LinkTargetService, LinkQueryService, ContractTargetService],
  exports: [LinkTargetService, LinkQueryService],
})
export class LinkTargetModule {}
