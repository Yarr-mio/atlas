import { Inject, Injectable } from '@nestjs/common';
import {
  type DocumentVersionParam,
  type UpdateVersionNoteInput,
  type VersionCompare,
  type VersionCompareQuery,
  type VersionList,
  type VersionParam,
  type VersionStatus,
  type WriteChangeNoteDraftInput,
} from '@polaris/schema';
import { compareVersions } from '@polaris/doc-model';
import { canApprove } from '@polaris/policy';
import { documentVersionUpdated, RealtimeBus } from '@/infra/realtime/index.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';
import { readCompareEnd } from '@/modules/version/compare-end.ts';
import {
  assertVersioned,
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';
import {
  VERSION_ROW_SELECT,
  versionItems,
} from '@/modules/version/version-list.ts';
import { documentVersionStatus } from '@/modules/version/version-status.ts';
import { writeNote } from '@/modules/version/write-note.ts';

/** 기획 문서 버전 태그(저장 L3 · CD-11 ~ CD-15 · CD-26 · CD-28): 상태 묻기 · 목록 · 비교 · 변경 노트 수정 */
@Injectable()
export class VersionService {
  private readonly scope: VersionScope;
  private readonly bus: RealtimeBus;
  private readonly judge: VersionJudge;
  private readonly approvers: PlanningApproverService;

  constructor(
    @Inject(VersionScope) scope: VersionScope,
    @Inject(RealtimeBus) bus: RealtimeBus,
    @Inject(VERSION_JUDGE) judge: VersionJudge,
    @Inject(PlanningApproverService) approvers: PlanningApproverService,
  ) {
    this.scope = scope;
    this.bus = bus;
    this.judge = judge;
    this.approvers = approvers;
  }

  async status(
    userId: string,
    params: DocumentVersionParam,
  ): Promise<VersionStatus> {
    const { document } = await this.scope.resolve(userId, params);
    return documentVersionStatus(document);
  }

  async list(
    userId: string,
    params: DocumentVersionParam,
  ): Promise<VersionList> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
    );
    const rows = await tenant.documentVersion.findMany({
      where: { documentId: document.id },
      select: VERSION_ROW_SELECT,
    });
    const approverIds = await this.approvers.approverIds(tenant, project.id);
    const members = await tenant.workspaceMember.findMany({
      select: { userId: true },
    });
    return {
      items: versionItems(rows, {
        currentVersionId: document.currentVersionId,
        memberIds: new Set(members.map((member) => member.userId)),
      }),
      canApprove: canApprove(actor, {
        workspaceId: project.workspaceId,
        approverIds,
      }),
    };
  }

  /** 태그 ↔ 태그 · 태그 ↔ 지금 비교(C15-2 · CD-28): 두 상태를 JSON으로 바꿔 anchor 단위로 견준다 */
  async compare(
    userId: string,
    params: DocumentVersionParam,
    { from, to }: VersionCompareQuery,
  ): Promise<VersionCompare> {
    const { tenant, document } = await this.scope.resolve(userId, params);
    assertVersioned(this.judge, document);
    const target = { id: document.id, type: document.type };
    const [before, after] = await Promise.all([
      readCompareEnd(tenant, target, from),
      readCompareEnd(tenant, target, to),
    ]);
    return {
      documentType: document.type,
      from: before.end,
      to: after.end,
      changes: compareVersions(before.content, after.content, document.type),
    };
  }

  /** 변경 노트만 고치고(CD-26) 커밋 뒤 SSE document_version을 낸다. 노트가 그대로면 아무것도 쓰지 않는다 */
  async editNote(
    userId: string,
    { versionId, ...params }: VersionParam,
    input: UpdateVersionNoteInput,
  ): Promise<void> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
      'version.tag',
    );
    const changed = await tenant.$transaction((tx) =>
      writeNote(tx, { documentId: document.id, versionId, userId }, input),
    );
    if (!changed) {
      return;
    }
    this.bus.publish(
      actor.workspaceId,
      documentVersionUpdated(project.id, document.id, versionId),
    );
  }

  /** 에이전트가 다음 버전 변경 노트 초안만 채운다(W14-05). 태그 생성/승인은 불가 */
  async writeChangeNoteDraft(
    userId: string,
    params: DocumentVersionParam,
    input: WriteChangeNoteDraftInput,
  ): Promise<{
    documentId: string;
    draftChangeSummary: string;
    draftChangeReason: string;
    updatedAt: string;
  }> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    assertVersioned(this.judge, document);
    const updatedAt = new Date();
    await tenant.document.update({
      where: { id: document.id },
      data: {
        draftChangeSummary: input.changeSummary,
        draftChangeReason: input.changeReason,
        draftChangeNoteUpdatedAt: updatedAt,
      },
    });
    this.bus.publish(
      actor.workspaceId,
      documentVersionUpdated(project.id, document.id, document.id),
    );
    return {
      documentId: document.id,
      draftChangeSummary: input.changeSummary,
      draftChangeReason: input.changeReason,
      updatedAt: updatedAt.toISOString(),
    };
  }
}
