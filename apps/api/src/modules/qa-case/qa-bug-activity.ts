import { parseMentionIds, type QaBugActivityDetail } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { resolveMentions } from '@/modules/comment/comment-mentions.ts';

export type ActivityTx = Pick<
  TenantClient,
  'qaBugActivity' | 'workspaceMember'
>;

/** 활동 기록 한 줄 저장, 멘션은 팀원만 남기고 멘션된 팀원 id 반환 */
export async function writeBugActivity(
  tx: ActivityTx,
  input: {
    workspaceId: string;
    bugReportId: string;
    actorId: string;
    via?: string | null;
    body: string;
    detail?: QaBugActivityDetail;
  },
): Promise<string[]> {
  const mentions =
    parseMentionIds(input.body).length > 0
      ? await resolveMentions(tx, input.body)
      : { body: input.body, userIds: [] };
  await tx.qaBugActivity.create({
    data: {
      workspaceId: input.workspaceId,
      bugReportId: input.bugReportId,
      actorId: input.actorId,
      via: blankVia(input.via),
      body: mentions.body,
      ...(input.detail === undefined ? {} : { detail: input.detail }),
    },
  });
  return mentions.userIds;
}

function blankVia(via: string | null | undefined): string | null {
  if (via === undefined || via === null) {
    return null;
  }
  const trimmed = via.trim();
  return trimmed === '' ? null : trimmed;
}
