import {
  AuditAction,
  PLANNING_KIND_LABEL,
  type PlanningKind,
  versionName,
} from '@polaris/schema';
import { lockDocument } from '@/infra/prisma/index.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { recordAudit } from '@/modules/workspace/audit.service.ts';

const AUDIT_TARGET_DOCUMENT = 'document';
const NO_VERSION = '버전 없음';

export interface RestoreRecord {
  workspaceId: string;
  documentId: string;
  documentType: PlanningKind;
  userId: string;
  version: { id: string; label: string };
  reason: string | null;
}

function changeText(from: string | null, to: string): string {
  return `${from === null ? NO_VERSION : versionName(from)} → ${versionName(to)}`;
}

/**
 * 트랜잭션 안 복원 기록(CD-16): 현재 버전을 고른 버전으로 옮기고 "v1.0.3 → v1.0.2"와 사유를 감사 로그에 남긴다.
 * 새 버전 행은 만들지 않는다. 복원 직전 현재 버전 id를 돌려준다
 */
export async function writeRestore(
  tx: StoreTx,
  record: RestoreRecord,
): Promise<string | null> {
  const { workspaceId, documentId, documentType, version } = record;
  await lockDocument(tx, workspaceId, documentId);
  const { currentVersion: from } = await tx.document.findUniqueOrThrow({
    where: { id: documentId },
    select: { currentVersion: { select: { id: true, label: true } } },
  });
  const fromLabel = from?.label ?? null;
  await tx.document.update({
    where: { id: documentId },
    data: { currentVersionId: version.id },
  });
  await recordAudit(tx, {
    workspaceId,
    actorUserId: record.userId,
    action: AuditAction.VersionRestore,
    targetType: AUDIT_TARGET_DOCUMENT,
    targetId: documentId,
    targetLabel: `${PLANNING_KIND_LABEL[documentType]} ${changeText(fromLabel, version.label)}`,
    metadata: {
      versionId: version.id,
      from: fromLabel,
      to: version.label,
      reason: record.reason,
    },
  });
  return from?.id ?? null;
}
