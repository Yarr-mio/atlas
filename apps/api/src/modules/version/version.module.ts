import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { VersionController } from '@/modules/version/version.controller.ts';
import {
  tagsVersions,
  VERSION_JUDGE,
} from '@/modules/version/version-judge.ts';
import { VersionRestoreService } from '@/modules/version/version-restore.service.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import { VersionService } from '@/modules/version/version.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 기획 문서 버전 태그(저장 L3) · 목록 · 변경 노트 · 복원. 비교 · 승인은 W09-03 · 05가 이 모듈에 더한다 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, DocumentModule],
  controllers: [VersionController],
  providers: [
    VersionScope,
    VersionService,
    VersionRestoreService,
    { provide: VERSION_JUDGE, useValue: tagsVersions },
  ],
})
export class VersionModule {}
