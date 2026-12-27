import {
  QaBugActivityDetail,
  QaBugEnvironment,
  type QaBugDetail,
  type QaBugFixLink,
  QaBugFixLink as QaBugFixLinkSchema,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  personOf,
  type QaBugRow,
  toQaBugReport,
} from '@/modules/qa-case/qa-bug-view.ts';

type ViewTx = Pick<
  TenantClient,
  'qaCase' | 'qaTcWorkbook' | 'anchor' | 'devDoc' | 'devBranch'
>;

function fixLinksOf(value: unknown): QaBugFixLink[] {
  const parsed = QaBugFixLinkSchema.array().safeParse(value);
  return parsed.success ? parsed.data : [];
}

/** 값이 없거나 읽을 수 없으면 일반 기록 */
export function detailOf(value: unknown): QaBugActivityDetail | null {
  const parsed = QaBugActivityDetail.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function failEnvOf(
  value: string | null,
): QaBugDetail['fixes'][number]['failEnvironment'] {
  const parsed = QaBugEnvironment.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type QaBugDetailRow = QaBugRow & {
  createdBy: string;
  assigneeId: string | null;
  assigner: { id: string; name: string } | null;
  fixes: {
    id: string;
    round: number;
    cause: string;
    action: string;
    extraAction: string | null;
    deploy: string | null;
    links: unknown;
    via: string | null;
    failMemo: string | null;
    failEnvironment: string | null;
    createdAt: Date;
    creator: { id: string; name: string };
    failActor: { id: string; name: string } | null;
    verifier: { id: string; name: string } | null;
  }[];
  activities: {
    id: string;
    via: string | null;
    body: string;
    detail: unknown;
    createdAt: Date;
    actor: { id: string; name: string };
  }[];
};

/** 상세 행을 화면 응답으로 바꿈 */
export async function toQaBugDetail(
  tx: ViewTx,
  projectId: string,
  row: QaBugDetailRow,
): Promise<QaBugDetail> {
  const report = await toQaBugReport(tx, projectId, row);
  return {
    ...report,
    assignedBy: personOf(row.assigner),
    fixRound: row.fixes.length,
    fixes: row.fixes.map((fix) => ({
      id: fix.id,
      round: fix.round,
      cause: fix.cause,
      action: fix.action,
      extraAction: fix.extraAction,
      deploy: fix.deploy,
      links: fixLinksOf(fix.links),
      via: fix.via,
      verifier: personOf(fix.verifier) ?? report.createdBy,
      failMemo: fix.failMemo,
      failEnvironment: failEnvOf(fix.failEnvironment),
      failBy: personOf(fix.failActor),
      createdBy: { userId: fix.creator.id, name: fix.creator.name },
      createdAt: fix.createdAt.toISOString(),
    })),
    activities: row.activities.map((item) => ({
      id: item.id,
      actor: { userId: item.actor.id, name: item.actor.name },
      via: item.via,
      body: item.body,
      detail: detailOf(item.detail),
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
