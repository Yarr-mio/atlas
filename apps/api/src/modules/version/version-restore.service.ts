import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { restoreState } from '@polaris/doc-model';
import {
  type DocumentVersionParam,
  ErrorCode,
  type PlanningKind,
  type RestoreVersionInput,
  type VersionParam,
  type VersionStatus,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  auditLogAdded,
  documentVersionUpdated,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { stateContent } from '@/modules/version/state-content.ts';
import {
  assertVersioned,
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import { findDocumentVersion } from '@/modules/version/version-lookup.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import { documentVersionStatus } from '@/modules/version/version-status.ts';
import { writeRestore } from '@/modules/version/write-restore.ts';

const RESTORE_REJECTED = '이 버전은 지금 문서 구조로 복원할 수 없습니다.';

function restoreRejected(): AppError {
  return new AppError(
    ErrorCode.VersionRestoreRejected,
    HttpStatus.CONFLICT,
    RESTORE_REJECTED,
  );
}

/** 열린 문서에 쓰기 전에 저장 때와 같은 검증을 먼저 돌린다. 지금 문서 구조로 읽을 수 없는 버전이면 409 */
function assertRestorable(state: Uint8Array, kind: PlanningKind): void {
  try {
    stateContent(state, kind);
  } catch {
    throw restoreRejected();
  }
}

/**
 * 버전 복원(CD-16 · 저장 L3 "복원"): 열린 문서(없으면 불러온 문서)를 그 버전의 내용으로 되돌려 저장하고,
 * 현재 버전을 옮긴 뒤 감사 로그를 남긴다. 새 버전 행은 만들지 않는다
 */
@Injectable()
export class VersionRestoreService {
  private readonly scope: VersionScope;
  private readonly live: LiveDocuments;
  private readonly bus: RealtimeBus;
  private readonly judge: VersionJudge;

  constructor(
    @Inject(VersionScope) scope: VersionScope,
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(RealtimeBus) bus: RealtimeBus,
    @Inject(VERSION_JUDGE) judge: VersionJudge,
  ) {
    this.scope = scope;
    this.live = live;
    this.bus = bus;
    this.judge = judge;
  }

  async restore(
    userId: string,
    { versionId, ...params }: VersionParam,
    { reason }: RestoreVersionInput,
  ): Promise<VersionStatus> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
      'version.restore',
    );
    assertVersioned(this.judge, document);
    const version = await findDocumentVersion(tenant, document.id, versionId, {
      id: true,
      label: true,
      state: true,
    });
    assertRestorable(version.state, document.type);
    const target = {
      workspaceId: actor.workspaceId,
      projectId: project.id,
      documentId: document.id,
      documentType: document.type,
    };
    const stored = await this.live.replace({
      target,
      userId,
      write: (doc) => restoreState(doc, version.state),
    });
    if (!stored.ok) {
      throw restoreRejected();
    }
    await tenant.$transaction((tx) =>
      writeRestore(tx, {
        workspaceId: actor.workspaceId,
        documentId: document.id,
        documentType: document.type,
        userId,
        fromLabel: document.currentVersion?.label ?? null,
        version: { id: version.id, label: version.label },
        reason: reason || null,
      }),
    );
    this.bus.publish(
      actor.workspaceId,
      documentVersionUpdated(project.id, document.id, version.id),
      auditLogAdded(actor.workspaceId),
    );
    return this.statusAfter(userId, params);
  }

  private async statusAfter(
    userId: string,
    params: DocumentVersionParam,
  ): Promise<VersionStatus> {
    const { document } = await this.scope.resolve(userId, params);
    return documentVersionStatus(document);
  }
}
