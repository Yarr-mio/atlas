import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { VersionController } from '@/modules/version/version.controller.ts';
import { VersionApprovalController } from '@/modules/version/version-approval.controller.ts';
import { VersionApprovalService } from '@/modules/version/version-approval.service.ts';
import {
  tagsVersions,
  VERSION_JUDGE,
} from '@/modules/version/version-judge.ts';
import { VersionRestoreService } from '@/modules/version/version-restore.service.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import { VersionTagService } from '@/modules/version/version-tag.service.ts';
import { VersionService } from '@/modules/version/version.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 기획 문서 버전 태그(저장 L3) · 목록 · 변경 노트 · 비교 · 복원 · 승인 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, DocumentModule],
  controllers: [VersionController, VersionApprovalController],
  providers: [
    VersionScope,
    VersionService,
    VersionTagService,
    VersionRestoreService,
    VersionApprovalService,
    { provide: VERSION_JUDGE, useValue: tagsVersions },
  ],
  exports: [VersionScope, VersionService],
})
export class VersionModule {}
