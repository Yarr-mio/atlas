import type { IssueLink, LinkTarget } from '@polaris/schema';
import { IssueLinkKind } from '@polaris/schema';

/** 이미 있는 담당과 직접 뺀 사람은 건너뛰고 자동 담당을 더함 */
export function mergeAutoAssignees(
  current: readonly string[],
  autoIds: readonly string[],
  skipped: ReadonlySet<string>,
): string[] {
  const next = [...current];
  for (const id of autoIds) {
    if (!skipped.has(id) && !next.includes(id)) {
      next.push(id);
    }
  }
  return next;
}

/** 고른 기획 항목과 이슈 연결이 같은지 */
export function linksMatchTargets(
  links: readonly IssueLink[],
  targets: readonly LinkTarget[],
): boolean {
  return links.some((link) => {
    if (link.kind !== IssueLinkKind.enum.planning) {
      return false;
    }
    return targets.some(
      (target) =>
        target.documentId === link.target.documentId &&
        target.itemKey === link.target.itemKey,
    );
  });
}

/** 고른 개발 문서와 이슈 연결이 같은지 */
export function linksMatchDocs(
  links: readonly IssueLink[],
  docIds: ReadonlySet<string>,
): boolean {
  return links.some(
    (link) =>
      link.kind === IssueLinkKind.enum.dev_doc && docIds.has(link.devDocId),
  );
}

/** 여러 사람 id를 중복 없이 모음 */
export function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}
