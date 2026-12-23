import type { PickedTarget } from '@/editors/links/hooks/use-link-writes';
import type { CandidateView } from '@/editors/links/lib/candidates';
import { targetKey } from '@/editors/links/lib/link-rows';
import { Badge } from '@/ui';

export interface CandidateListProps {
  /** 받기 전이면 undefined */
  candidates: readonly CandidateView[] | undefined;
  onPick: (target: PickedTarget) => void;
}

/** 후보 목록(C01-2): 이름 + 배지, 아래에 설명 한 줄 */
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
    <ul aria-label="연결 후보" className="flex max-h-80 flex-col overflow-auto">
      {candidates.map(({ target, name, badge, note }) => (
        <li key={targetKey(target.documentId, target.itemKey)}>
          <button
            type="button"
            className="flex w-full flex-col items-start gap-1 rounded-control px-2 py-1.5 text-left hover:bg-surface-hover"
            onClick={() => onPick(target)}
          >
            <span className="flex flex-wrap items-center gap-2 text-body-sm text-text">
              {name}
              {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
            </span>
            <span className="text-caption break-all text-text-tertiary">
              {note}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
