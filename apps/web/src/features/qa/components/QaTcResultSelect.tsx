import type { QaTcResult } from '@polaris/schema';
import type { MouseEvent } from 'react';
import {
  peersAt,
  type QaTcLocation,
  type QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import {
  QA_TC_RESULT_EMPTY,
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
} from '@/features/qa/lib/qa-tc-view';
import {
  selectionClass,
  useQaTcCellKeys,
} from '@/features/qa/hooks/qa-tc-grid-context';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import { Badge, cx, Select, type BadgeTone, type SelectOption } from '@/ui';

const OPTIONS: readonly SelectOption<string>[] = [
  { value: QA_TC_RESULT_EMPTY, label: QA_TC_RESULT_EMPTY_LABEL },
  { value: 'pass', label: QA_TC_RESULT_LABEL.pass },
  { value: 'fail', label: QA_TC_RESULT_LABEL.fail },
  { value: 'in_progress', label: QA_TC_RESULT_LABEL.in_progress },
];

const TONE: Record<QaTcResult, BadgeTone> = {
  pass: 'success',
  fail: 'danger',
  in_progress: 'warning',
};

const RING: Record<string, string> = {
  green: 'ring-presence-green',
  violet: 'ring-presence-violet',
  amber: 'ring-presence-amber',
};

function resultTone(value: QaTcResult | null): BadgeTone {
  return value === null ? 'neutral' : TONE[value];
}

function resultLabel(value: QaTcResult | null): string {
  return value === null ? QA_TC_RESULT_EMPTY_LABEL : QA_TC_RESULT_LABEL[value];
}

export interface QaTcResultSelectProps {
  label: string;
  value: QaTcResult | null;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onChange: (value: QaTcResult | null) => void;
  onLocate: (location: QaTcLocation | null) => void;
  point?: QaTcPoint;
  /** 환경 결과 칸의 알 수 없는 원문 */
  unknownText?: string;
}

function ResultLabel({
  value,
  unknownText,
}: {
  value: QaTcResult | null;
  unknownText?: string;
}) {
  if (unknownText !== undefined) {
    return (
      <span className="flex min-w-0 items-center gap-1" title={unknownText}>
        <span className="truncate text-body-sm text-text">{unknownText}</span>
        <Badge tone="warning">확인 필요</Badge>
      </span>
    );
  }
  return <Badge tone={resultTone(value)}>{resultLabel(value)}</Badge>;
}

function PeerNames({ peers }: { peers: readonly QaTcPeerSelection[] }) {
  return peers.map((peer) => (
    <span
      key={peer.userId}
      className={cx(
        'rounded-sm bg-surface px-1 text-tiny text-text-secondary ring-1',
        RING[peer.color],
      )}
    >
      {peer.name}
    </span>
  ));
}

const SINGLE_CLICK = 1;

function resultMouseHandlers(input: {
  point?: QaTcPoint;
  choosing: boolean;
  readOnly: boolean;
  startEditing: (point: QaTcPoint) => void;
}) {
  const { point, choosing, readOnly, startEditing } = input;
  return {
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      if (point && !choosing && !readOnly && event.detail === SINGLE_CLICK) {
        startEditing(point);
      }
    },
    onDoubleClick: (event: MouseEvent<HTMLDivElement>) => {
      if (!point || readOnly) {
        return;
      }
      startEditing(point);
      const button =
        event.currentTarget.querySelector<HTMLElement>('[role="combobox"]');
      requestAnimationFrame(() => button?.click());
    },
  };
}

function ResultControl({
  label,
  value,
  readOnly,
  onChange,
  unknownText,
}: {
  label: string;
  value: QaTcResult | null;
  readOnly: boolean;
  onChange: (value: QaTcResult | null) => void;
  unknownText?: string;
}) {
  if (readOnly) {
    return <ResultLabel value={value} unknownText={unknownText} />;
  }
  return (
    <div className="relative min-w-0 flex-1">
      <Select
        label={label}
        hideLabel
        size="sm"
        value={value ?? QA_TC_RESULT_EMPTY}
        options={OPTIONS}
        className="w-full border-transparent! bg-transparent aria-expanded:border-transparent! [&>span:first-child]:invisible"
        onChange={(next) =>
          onChange(next === QA_TC_RESULT_EMPTY ? null : (next as QaTcResult))
        }
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-2 flex items-center"
      >
        <ResultLabel value={value} unknownText={unknownText} />
      </span>
    </div>
  );
}

export function QaTcResultSelect({
  label,
  value,
  readOnly,
  location,
  peers,
  onChange,
  onLocate,
  point,
  unknownText,
}: QaTcResultSelectProps) {
  const here = peersAt(peers, location);
  const keys = useQaTcCellKeys();
  const marks = selectionClass(keys, point);
  const selected = marks.selected;
  const choosing = point === undefined || keys.isEditing(point);
  return (
    <div
      className={cx(
        'relative flex min-h-9 items-center gap-1 px-2',
        selected && 'bg-surface-selected',
        marks.active && 'ring-1 ring-inset ring-border-focus',
        here[0] && cx('ring-2 ring-inset', RING[here[0].color]),
      )}
      data-tc-row={point?.row}
      data-tc-col={point?.col}
      data-tc-selected={selected || undefined}
      onFocus={() => onLocate(location)}
      onBlur={() => onLocate(null)}
      {...resultMouseHandlers({
        point,
        choosing,
        readOnly,
        startEditing: keys.startEditing,
      })}
    >
      <ResultControl
        label={label}
        value={value}
        readOnly={readOnly}
        unknownText={unknownText}
        onChange={(next) => {
          onLocate(location);
          onChange(next);
        }}
      />
      <PeerNames peers={here} />
    </div>
  );
}
