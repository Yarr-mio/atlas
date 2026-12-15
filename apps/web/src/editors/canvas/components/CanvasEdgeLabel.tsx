import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/hooks/canvas-edge-context';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import { cx } from '@/ui';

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
  const done = useRef(false);
  const finish = (result: string | null) => {
    if (!done.current) {
      done.current = true;
      onDone(result);
    }
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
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
      className="w-32 rounded-sm border border-border-focus bg-surface px-1.5 text-caption text-text-primary outline-none"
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
            selected
              ? 'border-canvas-connector-selected text-text-primary'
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
