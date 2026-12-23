import { QA_BUG_SEQ_MAX, qaBugKey } from '@polaris/schema';

const BUG_KEY_PATTERN = /^BUG-([1-9]\d*)$/;

export const QA_BUG_KEY_KIND = {
  ok: 'ok',
  invalid: 'invalid',
} as const;

export type QaBugKeyParse =
  | { kind: typeof QA_BUG_KEY_KIND.ok; seq: number; key: string }
  | { kind: typeof QA_BUG_KEY_KIND.invalid };

/** 주소의 BUG 번호를 seq로 읽음 */
export function parseQaBugKey(value: string): QaBugKeyParse {
  const matched = BUG_KEY_PATTERN.exec(value);
  if (matched === null) {
    return { kind: QA_BUG_KEY_KIND.invalid };
  }
  const seq = Number(matched[1]);
  if (!Number.isInteger(seq) || seq < 1 || seq > QA_BUG_SEQ_MAX) {
    return { kind: QA_BUG_KEY_KIND.invalid };
  }
  if (qaBugKey(seq) !== value) {
    return { kind: QA_BUG_KEY_KIND.invalid };
  }
  return { kind: QA_BUG_KEY_KIND.ok, seq, key: value };
}
