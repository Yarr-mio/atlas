import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AuditAction,
  ErrorCode,
  SseEntity,
  type SseOp,
  TrashKind,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TrashItem as TrashItemRow } from '@/infra/prisma/index.ts';
import { auditLogAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import type { TrashClient, TrashTarget } from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';

export interface TrashActor {
  workspaceId: string;
  /** 30일 정리(시스템)는 null */
  userId: string | null;
}

/** 휴지통 쓰기(사람 요청 · 30일 정리)가 함께 쓰는 단계: 대상 찾기 · 항목 지우기 · 감사 로그 · 발행 */
@Injectable()
export class TrashSteps {
  private readonly targets: TrashTargets;
  private readonly audit: AuditService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(TrashTargets) targets: TrashTargets,
    @Inject(AuditService) audit: AuditService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.targets = targets;
    this.audit = audit;
    this.events = events;
  }

  /** 등록된 대상. 모르는 종류(등록 전 · 값이 틀림)면 undefined */
  findTarget(kind: string): TrashTarget | undefined {
    const parsed = TrashKind.safeParse(kind);
    return parsed.success ? this.targets.find(parsed.data) : undefined;
  }

  targetOf(kind: string): TrashTarget {
    const target = this.findTarget(kind);
    if (!target) {
      throw new AppError(
        ErrorCode.TrashKindUnsupported,
        HttpStatus.NOT_FOUND,
        '이 종류는 아직 휴지통에 넣을 수 없습니다.',
      );
    }
    return target;
  }

  /** 항목을 먼저 지워 같은 항목을 다루는 동시 요청이 한 번만 진행하게 한다. 이미 없으면 false */
  async takeItem(tx: TrashClient, item: TrashItemRow): Promise<boolean> {
    const { count } = await tx.trashItem.deleteMany({ where: { id: item.id } });
    return count > 0;
  }

  /** 대상을 영구 삭제하고, 함께 지운 하위 대상의 휴지통 항목도 지운다. 이미 없으면 false */
  async purgeItem(
    tx: TrashClient,
    target: TrashTarget,
    item: TrashItemRow,
  ): Promise<boolean> {
    if (!(await this.takeItem(tx, item))) {
      return false;
    }
    const removed = await target.purge(tx, item);
    await tx.trashItem.deleteMany({
      where: { kind: item.kind, targetId: { in: removed } },
    });
    return true;
  }

  record(
    tx: TrashClient,
    actor: TrashActor,
    action: AuditAction,
    item: TrashItemRow,
  ): Promise<void> {
    return this.audit.record(tx, {
      workspaceId: actor.workspaceId,
      actorUserId: actor.userId,
      action,
      targetType: item.kind,
      targetId: item.targetId,
      targetLabel: item.label,
      metadata: { projectId: item.projectId },
    });
  }

  /** 트랜잭션이 커밋된 뒤에 부른다(ST-11) */
  publish(workspaceId: string, item: TrashItemRow, op: SseOp): void {
    this.events.publish(
      workspaceId,
      {
        entity: SseEntity.enum.trash,
        op,
        id: item.id,
        projectId: item.projectId,
      },
      auditLogAdded(workspaceId),
    );
  }
}
