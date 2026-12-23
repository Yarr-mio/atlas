import type { LinkTarget, LinkTargetRef } from '@polaris/schema';
import type { DevDocOption } from '@/editors/links/dev/lib/dev-doc-options';
import { statusBadge } from '@/editors/links/dev/lib/status-chips';
import {
  ANCHOR_KIND_LABEL,
  DOCUMENT_KIND_LABEL,
  UNNAMED,
} from '@/editors/links/lib/link-labels';
import { targetKey } from '@/editors/links/lib/link-rows';
import type { BadgeTone } from '@/ui';

/** 후보 한 줄: 이름 + 배지, 아래에 설명 */
export interface CandidateView {
  readonly target: LinkTargetRef;
  readonly name: string;
  readonly badge: { readonly label: string; readonly tone: BadgeTone } | null;
  readonly note: string;
}

/** 기획 항목 후보(C01-2): 코드 배지, 문서 종류 · 유형 */
function planningCandidate(target: LinkTarget): CandidateView {
  const { documentId, itemKey, documentKind, kind, label, code } = target;
  return {
    target: { documentId, itemKey },
    name: label || UNNAMED,
    badge: code ? { label: code, tone: 'neutral' } : null,
    note: `${DOCUMENT_KIND_LABEL[documentKind]} · ${ANCHOR_KIND_LABEL[kind]}`,
  };
}

/** 개발 문서 후보(C01-1): 상태 배지, 경로. 대상 문서 · 항목이 모두 그 문서 id다(CD-3) */
function devDocCandidate({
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

/**
 * 기획 항목 뒤에 개발 문서를 잇고 hidden을 뺀다. 한쪽을 아직 받지 못했으면(undefined) 받은 쪽만 보이고,
 * 보일 것이 하나도 없으면 undefined(불러오는 중)
 */
export function mergeCandidates(
  planning: readonly LinkTarget[] | undefined,
  devDocs: readonly DevDocOption[] | undefined,
  hidden: ReadonlySet<string>,
): CandidateView[] | undefined {
  const shown = [
    ...(planning ?? []).map(planningCandidate),
    ...(devDocs ?? []).map(devDocCandidate),
  ].filter(
    ({ target }) => !hidden.has(targetKey(target.documentId, target.itemKey)),
  );
  const loading = planning === undefined || devDocs === undefined;
  return shown.length === 0 && loading ? undefined : shown;
}
