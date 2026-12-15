import { useRelationLinkingContext } from '@/editors/policy/relations/hooks/relation-linking';
import type { RelationLinkTarget } from '@/editors/policy/relations/hooks/relation-linking';
import { cx } from '@/ui';

export interface RelationPickButtonProps {
  target: RelationLinkTarget;
  /** 예: "회원 표 머리", "2행 연결점" */
  label: string;
}

/**
 * `관계 연결` 중 표 머리 · 행 연결점 위에 덮는 고르기 단추(POL-7).
 * 시작을 고른 뒤에는 같은 종류의 다른 끝만 고를 수 있다
 */
export function RelationPickButton({ target, label }: RelationPickButtonProps) {
  const linking = useRelationLinkingContext();
  if (!linking) {
    return null;
  }
  const { start } = linking;
  const isStart = start?.id === target.id;
  const disabled = start !== null && (isStart || start.kind !== target.kind);
  return (
    <button
      type="button"
      aria-label={`${label} ${start ? '대상' : '시작'}으로 고르기`}
      aria-pressed={isStart}
      disabled={disabled}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        linking.pick(target);
      }}
      className={cx(
        'nodrag nopan absolute inset-0 z-10 rounded-sm border-2 border-dashed border-canvas-connector-selected bg-accent-subtle/40 enabled:cursor-crosshair disabled:border-transparent disabled:bg-transparent',
        isStart && 'border-solid bg-accent-subtle/70',
      )}
    />
  );
}
