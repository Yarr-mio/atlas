import { SCREEN_NODE_LABEL } from '@polaris/doc-model';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useRef,
} from 'react';
import { LAYER_ICON } from '@/editors/design-canvas/layers/components/layer-icons';
import { LayerNameInput } from '@/editors/design-canvas/layers/components/LayerNameInput';
import { LAYER_ROW_ATTR } from '@/editors/design-canvas/layers/hooks/use-layer-drag';
import { LayerDropPosition } from '@/editors/design-canvas/layers/lib/layer-drop';
import {
  type LayerRow as LayerRowView,
  layerName,
} from '@/editors/design-canvas/layers/lib/layer-rows';
import { cx } from '@/ui';

/** 깊이 한 단계 들여쓰기 · 행 왼쪽 여백(px) */
const INDENT_PX = 16;
const ROW_START_PX = 8;
const SELECT_KEYS = new Set(['Enter', ' ']);

export interface LayerRowProps {
  row: LayerRowView;
  selected: boolean;
  /** Tab으로 들어오는 행(고른 행, 없으면 첫 행) */
  focusable: boolean;
  /** 끄는 행을 여기에 놓으면 갈 자리 */
  drop: LayerDropPosition | null;
  dragging: boolean;
  onSelect: (id: string, additive: boolean) => void;
  onToggle: (id: string) => void;
  onPointerDown: (id: string, event: PointerEvent) => void;
  /** 이름 바로 고치는 중(CV-25). 끝나면 새 이름, 취소면 null */
  onRenamed?: ((name: string | null) => void) | undefined;
}

const isAdditive = (event: MouseEvent | KeyboardEvent) =>
  event.shiftKey || event.metaKey || event.ctrlKey;

/** 사이 표시선(위 · 아래)과 안으로 넣기 강조 */
function DropMark({
  drop,
  indent,
}: {
  drop: LayerDropPosition | null;
  indent: number;
}) {
  if (drop === null || drop === LayerDropPosition.Inside) {
    return null;
  }
  return (
    <span
      aria-hidden
      data-testid="layer-drop-line"
      style={{ left: indent }}
      className={cx(
        'pointer-events-none absolute right-0 h-0.5 bg-accent',
        drop === LayerDropPosition.Before ? '-top-px' : '-bottom-px',
      )}
    />
  );
}

function Toggle({
  row,
  name,
  onToggle,
}: Pick<LayerRowProps, 'row' | 'onToggle'> & { name: string }) {
  if (!row.hasChildren) {
    return <span aria-hidden className="size-4 shrink-0" />;
  }
  return (
    <button
      type="button"
      aria-label={`${name} ${row.collapsed ? '펼치기' : '접기'}`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(row.node.id);
      }}
      className="flex size-4 shrink-0 items-center justify-center rounded text-icon hover:bg-surface-muted"
    >
      {row.collapsed ? (
        <ChevronRight aria-hidden className="size-3.5" />
      ) : (
        <ChevronDown aria-hidden className="size-3.5" />
      )}
    </button>
  );
}

/** 행 이름, 이름을 고치는 중이면 입력칸(CV-25) */
function RowName({
  row,
  name,
  onRenamed,
}: Pick<LayerRowProps, 'row' | 'onRenamed'> & { name: string }) {
  return onRenamed ? (
    <LayerNameInput
      initial={row.node.name}
      placeholder={SCREEN_NODE_LABEL[row.node.type]}
      onDone={onRenamed}
    />
  ) : (
    <span className="min-w-0 flex-1 truncate">{name}</span>
  );
}

/** 레이어 행(CV-34 · C05): 들여쓰기 = 깊이, ▾/▸, 종류 아이콘 · 이름, 오른쪽에 종류 이름 */
export function LayerRow({
  row,
  selected,
  focusable,
  drop,
  dragging,
  onSelect,
  onToggle,
  onPointerDown,
  onRenamed,
}: LayerRowProps) {
  const { node } = row;
  const name = layerName(node);
  const indent = ROW_START_PX + node.depth * INDENT_PX;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [selected]);
  return (
    <div
      ref={ref}
      role="treeitem"
      aria-label={name}
      aria-level={node.depth + 1}
      aria-selected={selected}
      {...(row.hasChildren ? { 'aria-expanded': !row.collapsed } : {})}
      {...{ [LAYER_ROW_ATTR]: node.id }}
      data-drop={drop ?? undefined}
      tabIndex={focusable ? 0 : -1}
      style={{ paddingLeft: indent }}
      onPointerDown={(event) => onPointerDown(node.id, event)}
      onClick={(event) => onSelect(node.id, isAdditive(event))}
      onKeyDown={(event) => {
        if (SELECT_KEYS.has(event.key)) {
          event.preventDefault();
          onSelect(node.id, isAdditive(event));
        }
      }}
      className={cx(
        'relative flex h-7 cursor-default items-center gap-1.5 pr-3 text-body-sm text-text outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus',
        selected ? 'bg-surface-selected' : 'hover:bg-surface-hover',
        drop === LayerDropPosition.Inside &&
          'bg-accent-subtle ring-2 ring-inset ring-border-accent',
        dragging && 'opacity-50',
      )}
    >
      <Toggle row={row} name={name} onToggle={onToggle} />
      {LAYER_ICON[node.type]}
      <RowName row={row} name={name} onRenamed={onRenamed} />
      <span className="shrink-0 text-caption text-text-tertiary">
        {SCREEN_NODE_LABEL[node.type]}
      </span>
      <DropMark drop={drop} indent={indent} />
    </div>
  );
}
