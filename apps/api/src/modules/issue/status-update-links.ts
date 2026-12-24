import {
  type StatusUpdateLink,
  StatusUpdateLinkKind,
  StatusUpdateLinksInput,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { linkDocInvalid } from '@/modules/issue/issue-errors.ts';

type DocClient = Pick<TenantClient, 'devDoc'>;

/** 살아 있는 문서 id → 지금 이름 */
export type LinkTitles = ReadonlyMap<string, string>;

/** 관련 문서는 이 프로젝트의 살아 있는 개발 문서만 */
export async function assertLinkDocs(
  tenant: DocClient,
  projectId: string,
  docIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(docIds)];
  if (unique.length === 0) {
    return;
  }
  const count = await tenant.devDoc.count({
    where: { projectId, deletedAt: null, id: { in: unique } },
  });
  if (count !== unique.length) {
    throw linkDocInvalid();
  }
}

/** links jsonb는 문자열만 읽는다: 문서 id, 또는 id로 바꾸기 전에 남긴 글 */
function storedLinks(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function isDocId(link: string): boolean {
  return StatusUpdateLinksInput.safeParse([link]).success;
}

/** 기록들이 가리키는 문서 이름을 한 번에 읽는다 */
export async function readLinkTitles(
  tenant: DocClient,
  rows: readonly { links: unknown }[],
): Promise<LinkTitles> {
  const ids = new Set(
    rows.flatMap(({ links }) => storedLinks(links)).filter(isDocId),
  );
  if (ids.size === 0) {
    return new Map();
  }
  const docs = await tenant.devDoc.findMany({
    where: { id: { in: [...ids] }, deletedAt: null },
    select: { id: true, title: true },
  });
  return new Map(docs.map(({ id, title }) => [id, title]));
}

export function toStatusUpdateLinks(
  value: unknown,
  titles: LinkTitles,
): StatusUpdateLink[] {
  return storedLinks(value).map((link) =>
    isDocId(link)
      ? {
          kind: StatusUpdateLinkKind.DevDoc,
          devDocId: link,
          title: titles.get(link) ?? null,
        }
      : { kind: StatusUpdateLinkKind.Text, text: link },
  );
}
