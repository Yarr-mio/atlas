import {
  LinkTargetKind,
  QaTcRowLinkKind,
  type QaTcContent,
  type QaTcRowLink,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

type LinkDb = Pick<TenantClient, 'anchor' | 'devDoc' | 'devBranch'>;

function allLinks(content: QaTcContent): QaTcRowLink[] {
  return content.sheets.flatMap((sheet) =>
    sheet.rows.flatMap((row) => row.links ?? []),
  );
}

async function planningOk(
  tenant: LinkDb,
  projectId: string,
  links: readonly QaTcRowLink[],
): Promise<boolean> {
  const planning = links.filter(
    (link) => link.kind === QaTcRowLinkKind.planning,
  );
  if (planning.length === 0) {
    return true;
  }
  const rows = await tenant.anchor.findMany({
    where: {
      OR: planning.map((link) => ({
        documentId: link.documentId,
        itemKey: link.itemKey,
      })),
      deleted: false,
      kind: { in: [...LinkTargetKind.options] },
      document: { projectId, deletedAt: null },
    },
    select: { id: true },
  });
  const keys = new Set(
    planning.map((link) => `${link.documentId}:${link.itemKey}`),
  );
  return rows.length === keys.size;
}

async function docsOk(
  tenant: LinkDb,
  projectId: string,
  links: readonly QaTcRowLink[],
): Promise<boolean> {
  const ids = links
    .filter((link) => link.kind === QaTcRowLinkKind.devDoc)
    .map((link) => link.devDocId);
  if (ids.length === 0) {
    return true;
  }
  const rows = await tenant.devDoc.findMany({
    where: { id: { in: ids }, projectId, deletedAt: null },
    select: { id: true },
  });
  return rows.length === new Set(ids).size;
}

async function branchesOk(
  tenant: LinkDb,
  projectId: string,
  links: readonly QaTcRowLink[],
): Promise<boolean> {
  const ids = links
    .filter((link) => link.kind === QaTcRowLinkKind.branch)
    .map((link) => link.devBranchId);
  if (ids.length === 0) {
    return true;
  }
  const rows = await tenant.devBranch.findMany({
    where: { id: { in: ids }, projectId },
    select: { id: true },
  });
  return rows.length === new Set(ids).size;
}

/** TC 행 연결이 같은 프로젝트의 살아 있는 대상인지 */
export async function qaTcRowLinksValid(
  tenant: LinkDb,
  projectId: string,
  content: QaTcContent,
): Promise<boolean> {
  const links = allLinks(content);
  if (links.length === 0) {
    return true;
  }
  return (
    (await planningOk(tenant, projectId, links)) &&
    (await docsOk(tenant, projectId, links)) &&
    (await branchesOk(tenant, projectId, links))
  );
}
