import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { restoreState } from '@polaris/doc-model';
import {
  ChangeNoticeEvent,
  type DocumentContent,
  type DocumentVersionParam,
  ErrorCode,
  type PlanningKind,
  type RestoreVersionInput,
  SseOp,
  type VersionParam,
  type VersionStatus,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  auditLogAdded,
  documentVersionUpdated,
  inboxItemChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { sendChangeNotices } from '@/modules/change-notice/send-change-notices.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import {
  documentContent,
  stateContent,
} from '@/modules/version/state-content.ts';
import {
  assertVersioned,
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import { findDocumentVersion } from '@/modules/version/version-lookup.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import { documentVersionStatus } from '@/modules/version/version-status.ts';
import {
  type RestoreRecord,
  writeRestore,
} from '@/modules/version/write-restore.ts';

const RESTORE_REJECTED = '이 버전은 지금 문서 구조로 복원할 수 없습니다.';

interface RestoreRequest extends RestoreRecord {
  projectId: string;
  version: RestoreRecord['version'] & { state: Uint8Array };
}

function restoreRejected(): AppError {
  return new AppError(
    ErrorCode.VersionRestoreRejected,
    HttpStatus.CONFLICT,
    RESTORE_REJECTED,
  );
}

/** 열린 문서에 쓰기 전에 저장 때와 같은 검증을 먼저 돌린다. 지금 문서 구조로 읽을 수 없는 버전이면 409 */
function restorableContent(
  state: Uint8Array,
  kind: PlanningKind,
): DocumentContent {
  try {
    return stateContent(state, kind);
  } catch {
    throw restoreRejected();
  }
}

/**
 * 버전 복원(CD-16 · 저장 L3 "복원"): 열린 문서(없으면 불러온 문서)를 그 버전의 내용으로 되돌려 저장하고,
 * 같은 트랜잭션에서 현재 버전을 옮기고 감사 로그와 기획 변경 알림(CD-20)을 남긴다. 새 버전 행은 만들지 않는다.
 * 견줄 앞 내용은 문서에 쓰는 순간에 읽어, 두 번 눌러도 두 번째는 바뀐 것이 없어 알림이 가지 않는다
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
    const recipientIds = await this.write({
      workspaceId: actor.workspaceId,
      projectId: project.id,
      documentId: document.id,
      documentType: document.type,
      userId,
      version,
      reason: reason || null,
    });
    this.bus.publish(
      actor.workspaceId,
      documentVersionUpdated(project.id, document.id, version.id),
      auditLogAdded(actor.workspaceId),
      ...recipientIds.map((id) => inboxItemChanged(id, SseOp.enum.created)),
    );
    return this.statusAfter(userId, params);
  }

  /** 내용 · 현재 버전 · 감사 로그 · 알림을 한 트랜잭션으로 쓰고, 알림 받은 사람을 돌려준다 */
  private async write(request: RestoreRequest): Promise<string[]> {
    const { workspaceId, projectId, documentId, documentType } = request;
    const { userId, version } = request;
    const after = restorableContent(version.state, documentType);
    let before: DocumentContent | null = null;
    let recipientIds: string[] = [];
    const stored = await this.live.replace({
      target: { workspaceId, projectId, documentId, documentType },
      userId,
      write: (doc) => {
        before = documentContent(doc, documentType);
        restoreState(doc, version.state);
      },
      record: async (tx) => {
        const fromVersionId = await writeRestore(tx, request);
        recipientIds = await sendChangeNotices(tx, {
          workspaceId,
          document: { id: documentId, projectId },
          change: { before, after, documentType },
          actorId: userId,
          event: ChangeNoticeEvent.enum.restore,
          versionId: version.id,
          fromVersionId,
          restoreReason: request.reason,
        });
      },
    });
    if (!stored.ok) {
      throw restoreRejected();
    }
    return recipientIds;
  }

  private async statusAfter(
    userId: string,
    params: DocumentVersionParam,
  ): Promise<VersionStatus> {
    const { document } = await this.scope.resolve(userId, params);
    return documentVersionStatus(document);
  }
}
