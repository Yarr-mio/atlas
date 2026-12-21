import { QA_CASE_SEQ_MAX, qaCaseKey } from '@polaris/schema';

const QA_KEY_PATTERN = /^QA-([1-9]\d*)$/;

export const QA_CASE_KEY_KIND = {
  ok: 'ok',
  invalid: 'invalid',
  other: 'other',
} as const;

export type QaCaseKeyParse =
  | { kind: typeof QA_CASE_KEY_KIND.ok; seq: number; key: string }
  | { kind: typeof QA_CASE_KEY_KIND.invalid }
  | { kind: typeof QA_CASE_KEY_KIND.other };

/** 주소의 QA 번호를 seq로 읽으며 QA 번호로 시작하지 않으면 상세가 아닌 하위 경로임 */
export function parseQaCaseKey(value: string): QaCaseKeyParse {
  if (!value.startsWith('QA-')) {
    return { kind: QA_CASE_KEY_KIND.other };
  }
  const matched = QA_KEY_PATTERN.exec(value);
  if (matched === null) {
    return { kind: QA_CASE_KEY_KIND.invalid };
  }
  const seq = Number(matched[1]);
  if (!Number.isInteger(seq) || seq < 1 || seq > QA_CASE_SEQ_MAX) {
    return { kind: QA_CASE_KEY_KIND.invalid };
  }
  if (qaCaseKey(seq) !== value) {
    return { kind: QA_CASE_KEY_KIND.invalid };
  }
  return { kind: QA_CASE_KEY_KIND.ok, seq, key: value };
}
