import type { LinkPicking } from '@/editors/canvas/hooks/use-link-picking';
import { cx } from '@/ui';

export interface LinkPickButtonProps {
  linking: LinkPicking;
  targetId: string;
  /** 화면 읽기 도구에 알릴 이름(예: `saved_posting.user_id`) */
  name: string;
  /** 덮는 모양을 맞출 때(예: 알약 노드) */
  className?: string;
}

/** 잇는 중에 고를 수 있는 것(컬럼 줄 · 노드) 위에 덮는 고르기 단추. 부모가 자리(relative)를 준다 */
export function LinkPickButton({
  linking,
  targetId,
  name,
  className,
}: LinkPickButtonProps) {
  const isStart = linking.start === targetId;
  return (
    <button
      type="button"
      aria-label={`${name} ${linking.start === null ? '시작' : '대상'}으로 고르기`}
      aria-pressed={isStart}
      disabled={isStart}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        linking.pick(targetId);
      }}
      className={cx(
        'nodrag nopan absolute inset-0 z-10 border border-dashed border-canvas-connector-selected enabled:cursor-crosshair enabled:hover:bg-accent-subtle/60',
        isStart ? 'border-solid bg-accent-subtle/70' : 'bg-accent-subtle/30',
        className,
      )}
    />
  );
}
