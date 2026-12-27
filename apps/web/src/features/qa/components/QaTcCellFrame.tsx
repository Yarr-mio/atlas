import type { ReactNode, RefObject } from 'react';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import type { QaTcPeerSelection } from '@/features/qa/hooks/use-qa-tc-selection';
import { cx } from '@/ui';

const RING: Record<string, string> = {
  green: 'ring-presence-green',
  violet: 'ring-presence-violet',
  amber: 'ring-presence-amber',
};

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

/** 셀 전체 높이의 선택 배경과 테두리 */
export function CellMarks({
  marks,
  peers,
  className,
}: {
  marks: { selected: boolean; active: boolean };
  peers: readonly QaTcPeerSelection[];
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        'pointer-events-none absolute inset-0 -z-10',
        marks.selected && 'bg-surface-selected',
        marks.active && 'ring-1 ring-inset ring-border-focus',
        peers[0] && cx('ring-2 ring-inset', RING[peers[0].color]),
        className,
      )}
    />
  );
}

/** 입력칸의 선택 표시와 접속자 표시 */
export function CellFrame({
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
  if (!point) {
    return (
      <div
        ref={frame}
        className={cx(
          'relative h-full',
          peers[0] && cx('ring-2 ring-inset', RING[peers[0].color]),
        )}
      >
        {children}
        <PeerMarks peers={peers} />
      </div>
    );
  }
  return (
    <div
      ref={frame}
      className="group/cell"
      data-tc-row={point.row}
      data-tc-col={point.col}
      data-tc-selected={marks.selected || undefined}
    >
      <CellMarks
        marks={marks}
        peers={peers}
        className="border border-transparent group-focus-within/cell:border-border-focus group-focus-within/cell:shadow-focus"
      />
      <div className="relative">{children}</div>
      <PeerMarks peers={peers} />
    </div>
  );
}
