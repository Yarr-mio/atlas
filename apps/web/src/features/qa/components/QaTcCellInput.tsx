import type { CompositionEvent, FocusEvent } from 'react';
import { useQaTcInput } from '@/features/qa/hooks/use-qa-tc-input';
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
}: QaTcCellInputProps) {
  const input = useQaTcInput(value, onWrite, maxLength);
  const here = peersAt(peers, location);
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
    <div
      className={cx(
        'relative h-full',
        here[0] && cx('ring-2 ring-inset', RING[here[0].color]),
      )}
    >
      {multiline ? (
        <TextArea
          {...shared}
          rows={1}
          className={cx(
            CELL_FIELD,
            '[&>div]:py-2 [&_textarea]:field-sizing-content',
          )}
        />
      ) : (
        <Input {...shared} className={CELL_FIELD} />
      )}
      <PeerMarks peers={here} />
    </div>
  );
}
