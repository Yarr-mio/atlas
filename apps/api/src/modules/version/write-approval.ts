import { HttpStatus } from '@nestjs/common';
import { AuditAction, ErrorCode, versionName } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';

const NOT_APPROVED = '승인되지 않은 버전입니다.';

export type ApprovalTx = Pick<TenantClient, 'versionApproval' | 'auditLog'>;

export interface ApprovalTarget {
  workspaceId: string;
  userId: string;
  versionId: string;
  /** 감사 로그에 보일 이름: 프로젝트 키 · 문서 종류 · 번호 */
  label: string;
}

export function approvalLabel(
  projectKey: string,
  kindLabel: string,
  versionLabel: string,
): string {
  return `${projectKey} · ${kindLabel} · ${versionName(versionLabel)}`;
}

function audit(
  tx: ApprovalTx,
  target: ApprovalTarget,
  action: AuditAction,
  metadata: Record<string, string> = {},
): Promise<void> {
  return recordAudit(tx, {
    workspaceId: target.workspaceId,
    actorUserId: target.userId,
    action,
    targetType: AuditTarget.Version,
    targetId: target.versionId,
    targetLabel: target.label,
    metadata,
  });
}

/** 트랜잭션 안 승인(CD-32): 새 승인 행 + 감사 로그. 이미 승인됐으면 부분 UNIQUE 위반으로 실패한다 */
export async function writeApproval(
  tx: ApprovalTx,
  target: ApprovalTarget,
): Promise<void> {
  await tx.versionApproval.create({
    data: {
      workspaceId: target.workspaceId,
      versionId: target.versionId,
      approverId: target.userId,
    },
  });
  await audit(tx, target, AuditAction.VersionApprove);
}

/** 트랜잭션 안 승인 취소(CD-33): 취소되지 않은 승인에 누가 · 언제 · 왜를 채운다. 승인이 없으면 409 */
export async function writeRevocation(
  tx: ApprovalTx,
  target: ApprovalTarget,
  reason: string,
): Promise<void> {
  const { count } = await tx.versionApproval.updateMany({
    where: { versionId: target.versionId, revokedAt: null },
    data: {
      revokedBy: target.userId,
      revokedAt: new Date(),
      revokeReason: reason,
    },
  });
  if (count === 0) {
    throw new AppError(
      ErrorCode.VersionNotApproved,
      HttpStatus.CONFLICT,
      NOT_APPROVED,
    );
  }
  await audit(tx, target, AuditAction.VersionApprovalRevoke, { reason });
}
