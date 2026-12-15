import { type KeyboardEvent, type PointerEvent, useState } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/hooks/canvas-edge-context';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import { cx } from '@/ui';
import { useFinishOnce } from '@/shared/use-finish-once';

const EMPTY_LABEL = '이름 없음';
const ENTER = 'Enter';
const ESCAPE = 'Escape';
/** 이름과 선 사이 틈(px) */
const LABEL_GAP = 2;

export interface CanvasEdgeLabelProps {
  id: string;
  label: string;
  selected: boolean;
  /** 선 위 이름 자리(캔버스 좌표). 이름은 그 점 바로 위에 놓인다 */
  at: CanvasPoint;
  onDragStart: (event: PointerEvent<HTMLElement>) => void;
}

function LabelInput({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (value: string | null) => void;
}) {
  const [value, setValue] = useState(initial);
  // 리뷰(2026-12-17): 한 번만 끝내기 가드를 shared/use-finish-once로 옮겼다
  const finish = useFinishOnce(onDone);
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    // 리뷰(2026-12-17): 동작 바뀜. 한글 조합을 끝내는 Enter가 이름을 바로 써 마지막 글자가 빠질 수 있었다. 다른 입력칸처럼 조합 중 키는 넘긴다
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === ENTER) {
      finish(value);
    } else if (event.key === ESCAPE) {
      finish(null);
    }
  };
  return (
    <input
      aria-label="선 이름"
      autoFocus
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => finish(value)}
      className="w-32 rounded-sm border border-border-focus bg-surface px-1.5 text-caption text-text outline-none"
    />
  );
}

/**
 * 선 이름(POL-15): 테두리 있는 둥근 알약(D12). 눌러서 선을 고르고, 끌어서 선 위로 옮기고, 더블클릭해 고친다.
 * 이름이 없으면 고른 동안만 "이름 없음" 자리를 보여 준다
 */
export function CanvasEdgeLabel({
  id,
  label,
  selected,
  at,
  onDragStart,
}: CanvasEdgeLabelProps) {
  const { select, change } = useCanvasEdgeActions();
  const [editing, setEditing] = useState(false);
  if (label === '' && !selected && !editing) {
    return null;
  }
  const finish = (value: string | null) => {
    setEditing(false);
    if (value !== null && value !== label) {
      change?.(id, { label: value });
    }
  };
  return (
    <div
      data-testid="canvas-edge-label"
      style={{
        transform: `translate(-50%, -100%) translate(${at.x}px, ${at.y - LABEL_GAP}px)`,
      }}
      className="nodrag nopan pointer-events-auto absolute"
    >
      {editing ? (
        <LabelInput initial={label} onDone={finish} />
      ) : (
        <div
          onPointerDown={change ? onDragStart : undefined}
          onClick={() => select(id)}
          onDoubleClick={() => change && setEditing(true)}
          className={cx(
            'cursor-move rounded-full border bg-surface px-2 py-0.5 text-caption whitespace-nowrap select-none',
            // 리뷰(2026-12-17): 동작 바뀜. 없는 토큰 text-text-primary(색이 안 나와 물려받음)를 글자 기본색 text-text로 바꿨다(위 입력칸도 같음)
            selected
              ? 'border-canvas-connector-selected text-text'
              : 'border-border text-text-secondary',
            label === '' && 'text-text-tertiary',
          )}
        >
          {label === '' ? EMPTY_LABEL : label}
        </div>
      )}
    </div>
  );
}
