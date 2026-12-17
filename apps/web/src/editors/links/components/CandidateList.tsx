import type { LinkTarget } from '@polaris/schema';
import {
  ANCHOR_KIND_LABEL,
  DOCUMENT_KIND_LABEL,
} from '@/editors/links/lib/link-labels';
import { Badge } from '@/ui';

const UNNAMED = '이름 없음';

export interface CandidateListProps {
  /** 받기 전이면 undefined */
  candidates: readonly LinkTarget[] | undefined;
  onPick: (target: LinkTarget) => void;
}

/** 후보 목록(C01-2): 이름 + 코드 배지, 아래에 문서 종류 · 유형 */
export function CandidateList({ candidates, onPick }: CandidateListProps) {
  if (candidates === undefined) {
    return <p className="py-2 text-body-sm text-text-tertiary">불러오는 중</p>;
  }
  if (candidates.length === 0) {
    return (
      <p className="py-2 text-body-sm text-text-tertiary">
        찾는 항목이 없습니다
      </p>
    );
  }
  return (
    <ul aria-label="연결 후보" className="flex flex-col">
      {candidates.map((target) => (
        <li key={`${target.documentId}:${target.itemKey}`}>
          <button
            type="button"
            className="flex w-full flex-col items-start gap-1 rounded-control px-2 py-1.5 text-left hover:bg-surface-hover"
            onClick={() => onPick(target)}
          >
            <span className="flex flex-wrap items-center gap-2 text-body-sm text-text">
              {target.label || UNNAMED}
              {target.code && <Badge tone="neutral">{target.code}</Badge>}
            </span>
            <span className="text-caption text-text-tertiary">
              {DOCUMENT_KIND_LABEL[target.documentKind]} ·{' '}
              {ANCHOR_KIND_LABEL[target.kind]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
