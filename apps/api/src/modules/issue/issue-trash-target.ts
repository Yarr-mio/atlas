import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { issueKey, TrashKind } from '@polaris/schema';
import type {
  TrashClient,
  TrashTarget,
  TrashTargetRef,
} from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';

const LABEL_SEPARATOR = ' ';

/**
 * 이슈 휴지통 대상(저장 S-12, 개발 문서와 같은 방식). 휴지통 이슈는 목록 · 보드 · 상세에서 빠지고,
 * 그 하위 이슈는 상위 연결만 끊긴 것처럼 보이다가 되살리면 다시 이어진다(parent_id는 그대로 둔다)
 */
@Injectable()
export class IssueTrashTarget implements TrashTarget, OnModuleInit {
  readonly kind = TrashKind.enum.issue;
  readonly trashAction = 'issue.trash';
  readonly restoreAction = 'issue.trash';
  private readonly targets: TrashTargets;

  constructor(@Inject(TrashTargets) targets: TrashTargets) {
    this.targets = targets;
  }

  onModuleInit(): void {
    this.targets.register(this);
  }

  /** 휴지통 이름: `ATLAS-21 채팅 API` */
  async moveToTrash(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
    at: Date,
  ): Promise<string | null> {
    const row = await tx.issue.findFirst({
      where: { id: targetId, projectId, deletedAt: null },
      select: { number: true, title: true, project: { select: { key: true } } },
    });
    if (!row) {
      return null;
    }
    await tx.issue.update({ where: { id: targetId }, data: { deletedAt: at } });
    return [issueKey(row.project.key, row.number), row.title].join(
      LABEL_SEPARATOR,
    );
  }

  async restore(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
  ): Promise<void> {
    await tx.issue.updateMany({
      where: { id: targetId, projectId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  }

  /** 하위 이슈의 상위 연결을 먼저 끊는다(상위 외래키는 NO ACTION). 담당 · 기록 · 링크는 CASCADE */
  async purge(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
  ): Promise<string[]> {
    await tx.issue.updateMany({
      where: { parentId: targetId },
      data: { parentId: null },
    });
    const { count } = await tx.issue.deleteMany({
      where: { id: targetId, projectId },
    });
    return count > 0 ? [targetId] : [];
  }
}
