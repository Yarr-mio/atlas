import type { QaTcResult } from '@polaris/schema';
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
}

function ResultLabel({ value }: { value: QaTcResult | null }) {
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

export function QaTcResultSelect({
  label,
  value,
  readOnly,
  location,
  peers,
  onChange,
  onLocate,
}: QaTcResultSelectProps) {
  const here = peersAt(peers, location);
  return (
    <div
      className={cx(
        'relative flex min-h-9 items-center gap-1 px-2',
        here[0] && cx('ring-2 ring-inset', RING[here[0].color]),
      )}
      onFocus={() => onLocate(location)}
      onBlur={() => onLocate(null)}
    >
      {readOnly ? (
        <ResultLabel value={value} />
      ) : (
        <div className="relative min-w-0 flex-1">
          <Select
            label={label}
            hideLabel
            size="sm"
            value={value ?? QA_TC_RESULT_EMPTY}
            options={OPTIONS}
            className="w-full border-transparent! bg-transparent aria-expanded:border-transparent! [&>span:first-child]:invisible"
            onChange={(next) => {
              onLocate(location);
              onChange(
                next === QA_TC_RESULT_EMPTY ? null : (next as QaTcResult),
              );
            }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-2 flex items-center"
          >
            <ResultLabel value={value} />
          </span>
        </div>
      )}
      <PeerNames peers={here} />
    </div>
  );
}
