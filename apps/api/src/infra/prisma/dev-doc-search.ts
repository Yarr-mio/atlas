import {
  type AnchorSearchInput,
  containsPattern,
} from '@/infra/prisma/anchor-search.ts';
import { Prisma } from '@/infra/prisma/generated/client.ts';

export type DevDocSearchInput = AnchorSearchInput;

export interface DevDocSearchRow {
  devDocId: string;
  title: string;
  fileName: string;
  projectKey: string;
  projectName: string;
  current: boolean;
}

/**
 * 개발 문서 검색(W11-06): 파일명 · 제목 · 본문 Markdown 사본(사람용 · AI용, D-1).
 * 지운 문서 · 지운 프로젝트는 빼고, 이름이 맞은 문서를 본문만 맞은 문서보다 먼저, 그다음 최근에 바뀐 순.
 * 원시 SQL이라 테넌트 범위 클라이언트를 거치지 않으므로 workspace_id 조건을 직접 건다
 */
export function searchDevDocs(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  {
    workspaceId,
    query,
    currentProjectKey,
    limit,
    allowedProjectIds,
  }: DevDocSearchInput,
): Promise<DevDocSearchRow[]> {
  if (allowedProjectIds && allowedProjectIds.length === 0) {
    return Promise.resolve([]);
  }
  const projectFilter =
    allowedProjectIds && allowedProjectIds.length > 0
      ? Prisma.sql`AND p.id = ANY(${[...allowedProjectIds]}::uuid[])`
      : Prisma.empty;
  const pattern = containsPattern(query);
  return client.$queryRaw<DevDocSearchRow[]>`
    WITH hits AS (
      SELECT
        dd.id::text AS "devDocId",
        dd.title,
        dd.file_name AS "fileName",
        p.key AS "projectKey",
        p.name AS "projectName",
        COALESCE(p.key = ${currentProjectKey}, false) AS current,
        (dd.title ILIKE ${pattern} OR dd.file_name ILIKE ${pattern}) AS named,
        dd.updated_at
      FROM dev_doc dd
      JOIN project p ON p.workspace_id = dd.workspace_id AND p.id = dd.project_id
      WHERE dd.workspace_id = ${workspaceId}::uuid
        AND dd.deleted_at IS NULL
        AND p.deleted_at IS NULL
        ${projectFilter}
        AND (
          dd.title ILIKE ${pattern}
          OR dd.file_name ILIKE ${pattern}
          OR EXISTS (
            SELECT 1
            FROM document d
            JOIN document_content c ON c.workspace_id = d.workspace_id AND c.document_id = d.id
            WHERE d.workspace_id = dd.workspace_id
              AND d.dev_doc_id = dd.id
              AND d.deleted_at IS NULL
              AND c.markdown ILIKE ${pattern}
          )
        )
    ),
    ranked AS (
      SELECT *, row_number() OVER (
        PARTITION BY current ORDER BY named DESC, updated_at DESC, "devDocId"
      ) AS rank
      FROM hits
    )
    SELECT "devDocId", title, "fileName", "projectKey", "projectName", current
    FROM ranked
    WHERE rank <= ${limit}
    ORDER BY current DESC, rank`;
}
