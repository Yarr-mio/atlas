import type { ContractDoc, ContractKind, LinkTarget } from '@polaris/schema';
import { CONTRACT_KIND_LABEL } from '@/editors/links/dev/lib/contract-labels';
import type { DevDocOption } from '@/editors/links/dev/lib/dev-doc-options';
import { statusBadge } from '@/editors/links/dev/lib/status-chips';
import type { PickedTarget } from '@/editors/links/hooks/use-link-writes';
import {
  ANCHOR_KIND_LABEL,
  DOCUMENT_KIND_LABEL,
  UNNAMED,
} from '@/editors/links/lib/link-labels';
import { targetKey } from '@/editors/links/lib/link-rows';
import type { BadgeTone } from '@/ui';

/** 후보 한 줄: 이름 + 배지, 아래에 설명 */
export interface CandidateView {
  readonly target: PickedTarget;
  readonly name: string;
  readonly badge: { readonly label: string; readonly tone: BadgeTone } | null;
  readonly note: string;
}

/** 기획 항목 후보(C01-2): 코드 배지, 문서 종류 · 유형 */
export function planningCandidate(target: LinkTarget): CandidateView {
  const { documentId, itemKey, documentKind, kind, label, code } = target;
  return {
    target: { documentId, itemKey },
    name: label || UNNAMED,
    badge: code ? { label: code, tone: 'neutral' } : null,
    note: `${DOCUMENT_KIND_LABEL[documentKind]} · ${ANCHOR_KIND_LABEL[kind]}`,
  };
}

/** 개발 문서 후보(C01-1): 상태 배지, 경로. 대상 문서 · 항목이 모두 그 문서 id다(CD-3) */
export function devDocCandidate({
  id,
  title,
  path,
  status,
}: DevDocOption): CandidateView {
  return {
    target: { documentId: id, itemKey: id },
    name: title,
    badge: statusBadge(status),
    note: path,
  };
}

/** 이름에 검색어가 든 살아 있는 엔드포인트 · 테이블(C01-1). kinds로 유형을 좁힌다 */
export function contractCandidates(
  docs: readonly ContractDoc[],
  kinds: readonly ContractKind[],
  q: string,
): CandidateView[] {
  const needle = q.trim().toLowerCase();
  return docs.flatMap(({ documentId, title, items }) =>
    items
      .filter(
        ({ kind, label, deleted }) =>
          !deleted &&
          kinds.includes(kind) &&
          label.toLowerCase().includes(needle),
      )
      .map(({ itemKey, kind, label, contentHash }) => ({
        target: { documentId, itemKey, acknowledgedHash: contentHash },
        name: label || UNNAMED,
        badge: null,
        note: `${title} · ${CONTRACT_KIND_LABEL[kind]}`,
      })),
  );
}

/**
 * 여러 곳에서 찾은 후보를 순서대로 잇고 hidden을 뺀다. 아직 받지 못한 곳(undefined)이 있으면 받은 것만 보이고,
 * 보일 것이 하나도 없으면 undefined(불러오는 중)
 */
export function mergeCandidates(
  sources: readonly (readonly CandidateView[] | undefined)[],
  hidden: ReadonlySet<string>,
): CandidateView[] | undefined {
  const shown = sources
    .flatMap((source) => source ?? [])
    .filter(
      ({ target }) => !hidden.has(targetKey(target.documentId, target.itemKey)),
    );
  return shown.length === 0 && sources.includes(undefined) ? undefined : shown;
}
