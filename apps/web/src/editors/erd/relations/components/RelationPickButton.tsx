import type { RelationLinking } from '@/editors/erd/relations/hooks/use-relation-linking';
import { cx } from '@/ui';

export interface RelationPickButtonProps {
  linking: RelationLinking;
  columnId: string;
  /** `saved_posting.user_id` */
  name: string;
}

/** `관계 연결` 중 컬럼 줄 위에 덮는 고르기 단추 */
export function RelationPickButton({
  linking,
  columnId,
  name,
}: RelationPickButtonProps) {
  const isStart = linking.start === columnId;
  return (
    <button
      type="button"
      aria-label={`${name} ${linking.start === null ? '시작' : '대상'}으로 고르기`}
      aria-pressed={isStart}
      disabled={isStart}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        linking.pick(columnId);
      }}
      className={cx(
        'nodrag nopan absolute inset-0 z-10 border border-dashed border-canvas-connector-selected enabled:cursor-crosshair enabled:hover:bg-accent-subtle/60',
        isStart ? 'border-solid bg-accent-subtle/70' : 'bg-accent-subtle/30',
      )}
    />
  );
}
