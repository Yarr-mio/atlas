import type { TenantClient } from '@/infra/prisma/index.ts';

export type ActivityTx = Pick<TenantClient, 'qaBugActivity'>;

/** 활동 기록 한 줄 저장 */
export async function writeBugActivity(
  tx: ActivityTx,
  input: {
    workspaceId: string;
    bugReportId: string;
    actorId: string;
    via?: string | null;
    body: string;
  },
): Promise<void> {
  await tx.qaBugActivity.create({
    data: {
      workspaceId: input.workspaceId,
      bugReportId: input.bugReportId,
      actorId: input.actorId,
      via: blankVia(input.via),
      body: input.body,
    },
  });
}

function blankVia(via: string | null | undefined): string | null {
  if (via === undefined || via === null) {
    return null;
  }
  const trimmed = via.trim();
  return trimmed === '' ? null : trimmed;
}
