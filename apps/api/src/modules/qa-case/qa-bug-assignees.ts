import { type QaBugAssigneeOption, QaBugStatus } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

const FIX_STATUSES = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.fixing,
] as const;

/** 담당 후보 팀원과 각자 맡은 수정 대기와 수정 중 건수 */
export async function assigneeOptions(
  tenant: TenantClient,
  projectId: string,
): Promise<QaBugAssigneeOption[]> {
  const [members, counts] = await Promise.all([
    tenant.workspaceMember.findMany({
      include: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: 'asc' } },
    }),
    tenant.qaBugReport.groupBy({
      by: ['assigneeId'],
      where: {
        projectId,
        assigneeId: { not: null },
        status: { in: [...FIX_STATUSES] },
      },
      _count: { _all: true },
    }),
  ]);
  const countOf = new Map(
    counts.map((row) => [row.assigneeId, row._count._all]),
  );
  return members.map((member) => ({
    userId: member.user.id,
    name: member.user.name,
    fixCount: countOf.get(member.user.id) ?? 0,
  }));
}
