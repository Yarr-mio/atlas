import { Inject, Injectable } from '@nestjs/common';
import {
  ChangeNoticeEvent,
  type DocumentContent,
  type DocumentVersionParam,
  type NoticeRecipients,
  type NoticeRecipientsQuery,
  type PlanningKind,
  type VersionNoticeList,
  type VersionParam,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import type { NoticeChange } from '@/modules/change-notice/changed-items.ts';
import { readNoticeAnchors } from '@/modules/change-notice/notice-anchors.ts';
import { resolveRecipients } from '@/modules/change-notice/resolve-recipients.ts';
import {
  NEWEST_NOTICE_FIRST,
  VERSION_NOTICE_SELECT,
  versionNotices,
} from '@/modules/change-notice/version-notices.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import {
  documentContent,
  readableContent,
} from '@/modules/version/state-content.ts';
import {
  assertVersioned,
  tagsVersions,
} from '@/modules/version/version-judge.ts';
import { findDocumentVersion } from '@/modules/version/version-lookup.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';

interface NoticeDocumentRow {
  id: string;
  type: PlanningKind;
  currentVersionId: string | null;
}

/** 기획 변경 알림 보기: 보내기 전 받는 사람 미리 보기(CD-25)와 버전마다 받은 사람의 응답(CD-24) */
@Injectable()
export class ChangeNoticeService {
  private readonly scope: VersionScope;
  private readonly live: LiveDocuments;

  constructor(
    @Inject(VersionScope) scope: VersionScope,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.scope = scope;
    this.live = live;
  }

  /** 지금 태그 · 복원하면 받을 사람. 실제 발송과 같은 함수로 계산하고, 아무도 없으면 빈 목록이다 */
  async recipients(
    userId: string,
    params: DocumentVersionParam,
    query: NoticeRecipientsQuery,
  ): Promise<NoticeRecipients> {
    const { project, tenant, document } = await this.scope.resolve(
      userId,
      params,
    );
    assertVersioned(tagsVersions, document);
    const change =
      query.event === ChangeNoticeEvent.enum.tag
        ? await this.tagChange(tenant, document)
        : await this.restoreChange(tenant, document, query.versionId);
    if (!change) {
      return { people: [] };
    }
    const people = await resolveRecipients(tenant, {
      document: { id: document.id, projectId: project.id },
      change,
      actorId: userId,
    });
    return { people: people.map(({ id, name }) => ({ id, name })) };
  }

  async list(
    userId: string,
    { versionId, ...params }: VersionParam,
  ): Promise<VersionNoticeList> {
    const { tenant, document } = await this.scope.resolve(userId, params);
    await findDocumentVersion(tenant, document.id, versionId, { id: true });
    const [rows, members] = await Promise.all([
      tenant.changeNotice.findMany({
        where: { versionId },
        orderBy: NEWEST_NOTICE_FIRST,
        select: VERSION_NOTICE_SELECT,
      }),
      tenant.workspaceMember.findMany({ select: { userId: true } }),
    ]);
    return {
      items: versionNotices(
        rows,
        new Set(members.map((member) => member.userId)),
        await readNoticeAnchors(tenant, rows),
      ),
    };
  }

  /** 직전 현재 버전 → 지금 저장된 내용. 저장된 내용이 없으면 태그를 달 수 없어 null */
  private async tagChange(
    tenant: TenantClient,
    { id, type, currentVersionId }: NoticeDocumentRow,
  ): Promise<NoticeChange | null> {
    const after = await savedContent(tenant, id, type);
    if (!after) {
      return null;
    }
    if (currentVersionId === null) {
      return { before: null, after, documentType: type };
    }
    const { state } = await findDocumentVersion(tenant, id, currentVersionId, {
      state: true,
    });
    return {
      before: readableContent(state, type),
      after,
      documentType: type,
    };
  }

  /** 지금 내용(열려 있으면 열린 문서) → 고른 버전. 지금 구조로 읽을 수 없는 버전은 복원할 수 없어 null */
  private async restoreChange(
    tenant: TenantClient,
    { id, type }: NoticeDocumentRow,
    versionId: string,
  ): Promise<NoticeChange | null> {
    const { state } = await findDocumentVersion(tenant, id, versionId, {
      state: true,
    });
    const after = readableContent(state, type);
    if (!after) {
      return null;
    }
    const open = this.live.open(id);
    return {
      before: open
        ? documentContent(open.doc, type)
        : await savedContent(tenant, id, type),
      after,
      documentType: type,
    };
  }
}

async function savedContent(
  tenant: TenantClient,
  documentId: string,
  type: PlanningKind,
): Promise<DocumentContent | null> {
  const saved = await tenant.documentContent.findUnique({
    where: { documentId },
    select: { state: true },
  });
  return saved && readableContent(saved.state, type);
}
