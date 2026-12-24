import { Inject, Injectable } from '@nestjs/common';
import {
  ChangeNoticeEvent,
  type CreateVersionTagInput,
  type DocumentVersionParam,
  type PlanningKind,
  SseOp,
  type VersionStatus,
} from '@polaris/schema';
import {
  documentVersionTagged,
  inboxItemChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import type { NoticeChange } from '@/modules/change-notice/changed-items.ts';
import { sendChangeNotices } from '@/modules/change-notice/send-change-notices.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { savePendingEdits } from '@/modules/version/pending-edits.ts';
import {
  readableContent,
  stateContent,
} from '@/modules/version/state-content.ts';
import {
  assertVersioned,
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import { type WrittenTag, writeTag } from '@/modules/version/write-tag.ts';

function tagChange(
  { state, previous }: WrittenTag,
  documentType: PlanningKind,
): NoticeChange {
  return {
    before: previous && readableContent(previous.state, documentType),
    after: stateContent(state, documentType),
    documentType,
  };
}

/** 태그 달기(CD-12 ~ CD-15)와 기획 변경 알림(CD-20) */
@Injectable()
export class VersionTagService {
  private readonly scope: VersionScope;
  private readonly bus: RealtimeBus;
  private readonly judge: VersionJudge;
  private readonly live: LiveDocuments;

  constructor(
    @Inject(VersionScope) scope: VersionScope,
    @Inject(RealtimeBus) bus: RealtimeBus,
    @Inject(VERSION_JUDGE) judge: VersionJudge,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.scope = scope;
    this.bus = bus;
    this.judge = judge;
    this.live = live;
  }

  /**
   * 입력 중인 편집을 먼저 저장하고, 저장된 내용에 태그를 달고 같은 트랜잭션에서 알림을 만든다. 하나라도 실패하면 둘 다 남지 않는다.
   * 커밋 뒤 SSE document_version과 받는 사람마다 inbox_item을 낸다
   */
  async tag(
    userId: string,
    params: DocumentVersionParam,
    input: CreateVersionTagInput,
  ): Promise<VersionStatus> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
      'version.tag',
    );
    assertVersioned(this.judge, document);
    const { workspaceId } = actor;
    const { id: documentId, type: documentType } = document;
    const target = { workspaceId, documentId, documentType, userId };
    await savePendingEdits(this.live, {
      workspaceId,
      projectId: project.id,
      documentId,
      documentType,
    });
    const { written, recipientIds } = await tenant.$transaction(async (tx) => {
      const written = await writeTag(tx, target, input);
      const recipientIds = await sendChangeNotices(tx, {
        workspaceId,
        document: { id: documentId, projectId: project.id },
        change: tagChange(written, documentType),
        actorId: userId,
        event: ChangeNoticeEvent.enum.tag,
        versionId: written.versionId,
        fromVersionId: written.previous?.id ?? null,
        restoreReason: null,
      });
      return { written, recipientIds };
    });
    this.bus.publish(
      workspaceId,
      documentVersionTagged(project.id, documentId, written.versionId),
      ...recipientIds.map((id) => inboxItemChanged(id, SseOp.enum.created)),
    );
    return written.status;
  }
}
