import {
  useRef,
  type RefObject,
  type CompositionEvent,
  type FocusEvent,
  type ReactNode,
} from 'react';
import { useQaTcAutoHeight } from '@/features/qa/hooks/use-qa-tc-auto-height';
import {
  selectionClass,
  useQaTcCellKeys,
} from '@/features/qa/hooks/qa-tc-grid-context';
import { useQaTcInput } from '@/features/qa/hooks/use-qa-tc-input';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import {
  peersAt,
  type QaTcLocation,
  type QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import { cx, Input, TextArea } from '@/ui';

const RING: Record<string, string> = {
  green: 'ring-presence-green',
  violet: 'ring-presence-violet',
  amber: 'ring-presence-amber',
};

const ESCAPE_KEY = 'Escape';

const CELL_FIELD =
  '[&>div]:min-h-0 [&>div]:rounded-none [&>div]:border [&>div]:border-transparent [&>div]:bg-transparent [&>div]:px-2 [&>div]:py-1 [&>div]:focus-within:border-border-focus [&>div]:focus-within:shadow-focus [&_textarea]:text-body-sm [&_input]:text-body-sm';

export interface QaTcCellInputProps {
  label: string;
  value: string;
  maxLength: number;
  readOnly: boolean;
  multiline?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onWrite: (value: string) => void;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape?: () => void;
  point?: QaTcPoint;
}

function PeerMarks({ peers }: { peers: readonly QaTcPeerSelection[] }) {
  if (peers.length === 0) {
    return null;
  }
  return (
    <span className="pointer-events-none absolute top-0 right-0 z-10 flex gap-1">
      {peers.map((peer) => (
        <span
          key={peer.userId}
          className={cx(
            'rounded-sm bg-surface px-1 text-tiny text-text-secondary ring-1',
            RING[peer.color],
          )}
        >
          {peer.name}
        </span>
      ))}
    </span>
  );
}

function escapeHandler(onEscape?: () => void) {
  return (event: { key: string }) => {
    if (event.key === ESCAPE_KEY) {
      onEscape?.();
    }
  };
}

export function QaTcCellInput({
  label,
  value,
  maxLength,
  readOnly,
  multiline = false,
  placeholder,
  autoFocus,
  location,
  peers,
  onWrite,
  onLocate,
  onEscape,
  point,
}: QaTcCellInputProps) {
  const input = useQaTcInput(value, onWrite, maxLength);
  const here = peersAt(peers, location);
  const keys = useQaTcCellKeys();
  const marks = selectionClass(keys, point);
  const frame = useRef<HTMLDivElement>(null);
  useQaTcAutoHeight(frame, input.value, multiline);
  const shared = {
    'aria-label': label,
    value: input.value,
    maxLength,
    readOnly,
    placeholder,
    autoFocus,
    onFocus: () => onLocate(location),
    onBlur: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      input.onBlur(event.currentTarget.value);
      onLocate(null);
    },
    onChange: (event: { currentTarget: { value: string } }) =>
      input.onChange(event.currentTarget.value),
    onKeyDown: escapeHandler(onEscape),
    onCompositionStart: () => input.onCompositionStart(),
    onCompositionEnd: (
      event: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => input.onCompositionEnd(event.currentTarget.value),
  };
  return (
    <CellFrame point={point} marks={marks} peers={here} frame={frame}>
      {multiline ? (
        <TextArea
          {...shared}
          rows={1}
          className={cx(
            CELL_FIELD,
            '[&>div]:py-2 [&_textarea]:field-sizing-content [&_textarea]:overflow-hidden [&_textarea]:whitespace-pre-wrap',
          )}
        />
      ) : (
        <Input {...shared} className={CELL_FIELD} />
      )}
    </CellFrame>
  );
}

function CellFrame({
  point,
  marks,
  peers,
  children,
  frame,
}: {
  point?: QaTcPoint;
  marks: { selected: boolean; active: boolean };
  peers: readonly QaTcPeerSelection[];
  children: ReactNode;
  frame: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={frame}
      className={cx(
        'relative h-full',
        marks.selected && 'bg-surface-selected',
        marks.active && 'ring-1 ring-inset ring-border-focus',
        peers[0] && cx('ring-2 ring-inset', RING[peers[0].color]),
      )}
      data-tc-row={point?.row}
      data-tc-col={point?.col}
      data-tc-selected={marks.selected || undefined}
    >
      {children}
      <PeerMarks peers={peers} />
    </div>
  );
}
