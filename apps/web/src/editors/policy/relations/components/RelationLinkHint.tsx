import type { RelationLinking } from '@/editors/policy/relations/hooks/relation-linking';

const PICK_START = '시작할 표 머리나 행 연결점(○)을 고르세요 · Esc로 취소';
const PICK_TARGET = '이을 대상을 고르세요(같은 종류끼리) · Esc로 취소';

export interface RelationLinkHintProps {
  /** 관계 연결 중이 아니면 null */
  linking: RelationLinking | null;
  notice: string | null;
}

/** `관계 연결` 중 캔버스 위 안내(POL-7) */
export function RelationLinkHint({ linking, notice }: RelationLinkHintProps) {
  if (!linking) {
    return null;
  }
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-control bg-surface-inverse px-3 py-1.5 text-body-sm text-text-inverse shadow-popover"
    >
      {notice ?? (linking.start ? PICK_TARGET : PICK_START)}
    </div>
  );
}
