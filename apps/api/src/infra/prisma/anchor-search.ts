import { Prisma } from '@/infra/prisma/generated/client.ts';

export interface AnchorSearchInput {
  workspaceId: string;
  query: string;
  /** 이 키의 프로젝트 결과를 따로 묶는다. 없으면 모두 다른 프로젝트 */
  currentProjectKey: string | null;
  /** 지금 프로젝트 · 다른 프로젝트 묶음마다 최대 개수 */
  limit: number;
  /** 허용된 프로젝트 ID 목록. 없으면(null/undefined) 워크스페이스 전체 */
  allowedProjectIds?: readonly string[] | null;
}

export interface AnchorSearchRow {
  itemKey: string;
  anchorKind: string;
  label: string;
  code: string | null;
  documentId: string;
  documentKind: string;
  projectKey: string;
  projectName: string;
  current: boolean;
}

const LIKE_SPECIAL = /[\\%_]/g;

/** ILIKE 패턴: 검색어를 글자 그대로 포함 */
export function containsPattern(query: string): string {
  return `%${query.replace(LIKE_SPECIAL, (char) => `\\${char}`)}%`;
}

/**
 * 기획 항목(anchor) 이름 · 코드 검색(P-8, pg_trgm). 고정 문서 항목은 넣지 않고, 지운 항목 · 지운 문서 · 지운 프로젝트는 빼고,
 * 지금 프로젝트 · 다른 프로젝트 묶음마다 닮은 정도(similarity) 순으로 limit개씩 돌려준다.
 * 원시 SQL이라 테넌트 범위 클라이언트를 거치지 않으므로 workspace_id 조건을 직접 건다
 */
export function searchAnchors(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  {
    workspaceId,
    query,
    currentProjectKey,
    limit,
    allowedProjectIds,
  }: AnchorSearchInput,
): Promise<AnchorSearchRow[]> {
  if (allowedProjectIds && allowedProjectIds.length === 0) {
    return Promise.resolve([]);
  }
  const projectFilter =
    allowedProjectIds && allowedProjectIds.length > 0
      ? Prisma.sql`AND p.id = ANY(${[...allowedProjectIds]}::uuid[])`
      : Prisma.empty;
  const pattern = containsPattern(query);
  return client.$queryRaw<AnchorSearchRow[]>`
    WITH hits AS (
      SELECT
        a.item_key::text AS "itemKey",
        a.kind::text AS "anchorKind",
        a.label,
        a.code,
        d.id::text AS "documentId",
        d.type::text AS "documentKind",
        p.key AS "projectKey",
        p.name AS "projectName",
        COALESCE(p.key = ${currentProjectKey}, false) AS current,
        GREATEST(similarity(a.label, ${query}), similarity(COALESCE(a.code, ''), ${query})) AS score
      FROM anchor a
      JOIN document d ON d.workspace_id = a.workspace_id AND d.id = a.document_id
      JOIN project p ON p.workspace_id = d.workspace_id AND p.id = d.project_id
      WHERE a.workspace_id = ${workspaceId}::uuid
        AND NOT a.deleted
        AND d.type <> 'dev_doc'
        AND d.deleted_at IS NULL
        AND p.deleted_at IS NULL
        ${projectFilter}
        AND (a.label ILIKE ${pattern} OR a.code ILIKE ${pattern})
    ),
    ranked AS (
      SELECT *, row_number() OVER (
        PARTITION BY current ORDER BY score DESC, label, "itemKey"
      ) AS rank
      FROM hits
    )
    SELECT "itemKey", "anchorKind", label, code, "documentId", "documentKind",
      "projectKey", "projectName", current
    FROM ranked
    WHERE rank <= ${limit}
    ORDER BY current DESC, rank`;
}
