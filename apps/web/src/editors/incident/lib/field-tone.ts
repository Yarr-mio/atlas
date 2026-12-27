import {
  QA_TC_STATUS_TODO,
  type QaIncidentFieldAttrs,
  QaIncidentFieldKind,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

const K = QaIncidentFieldKind.enum;

/** TC의 Status, Select 라벨과 같은 색 */
const OPTION_TONE: Readonly<Record<string, BadgeTone>> = {
  todo: 'neutral',
  in_progress: 'info',
  pass: 'success',
  fail: 'danger',
  happy_path: 'success',
  edge: 'warning',
  regression: 'review',
  normal: 'neutral',
};

/** 아직 고르지 않은 칸에 보일 이름 */
export const FIELD_EMPTY_LABEL: Readonly<Record<QaIncidentFieldKind, string>> =
  {
    status: '상태',
    select: '선택',
    person: '사람',
    date: '날짜',
    url: 'URL',
  };

/** 넣을 때의 값, Status는 TC처럼 할 일로 시작 */
export function initialFieldValue(kind: QaIncidentFieldKind): string {
  return kind === K.status ? QA_TC_STATUS_TODO : '';
}

export function fieldTone({
  kind,
  value,
}: Pick<QaIncidentFieldAttrs, 'kind' | 'value'>): BadgeTone {
  if (value === '') {
    return 'outline';
  }
  if (kind === K.url) {
    return 'info';
  }
  return OPTION_TONE[value] ?? (kind === K.select ? 'info' : 'neutral');
}
