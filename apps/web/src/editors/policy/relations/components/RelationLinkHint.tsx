import { CanvasHint } from '@/editors/canvas';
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
    // 리뷰(2026-12-17): 알약 마크업을 canvas의 CanvasHint로 옮겼다(IA와 같은 마크업)
    <CanvasHint>
      {notice ?? (linking.start ? PICK_TARGET : PICK_START)}
    </CanvasHint>
  );
}
