import { QaTcColumnType, type QaTcOption } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

const STATUS_TONE: Record<string, BadgeTone> = {
  todo: 'neutral',
  in_progress: 'info',
  pass: 'success',
  fail: 'danger',
};

const SELECT_TONE: Record<string, BadgeTone> = {
  happy_path: 'success',
  edge: 'warning',
  regression: 'review',
  normal: 'neutral',
};

const CYCLE: readonly BadgeTone[] = [
  'info',
  'review',
  'warning',
  'success',
  'danger',
  'neutral',
];

/** Status와 Select 선택지의 라벨 색 */
export function qaTcOptionTone(
  type: string,
  option: QaTcOption,
  index: number,
): BadgeTone {
  if (type === QaTcColumnType.status) {
    return STATUS_TONE[option.id] ?? 'neutral';
  }
  return SELECT_TONE[option.id] ?? CYCLE[index % CYCLE.length] ?? 'neutral';
}
