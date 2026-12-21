import { QA_CASE_SEQ_MAX } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { parseQaCaseKey } from '@/features/qa/lib/case-key';

describe('parseQaCaseKey', () => {
  it('QA-3을 seq 3으로 읽는다', () => {
    expect(parseQaCaseKey('QA-3')).toEqual({
      kind: 'ok',
      seq: 3,
      key: 'QA-3',
    });
    expect(parseQaCaseKey(`QA-${QA_CASE_SEQ_MAX}`)).toEqual({
      kind: 'ok',
      seq: QA_CASE_SEQ_MAX,
      key: `QA-${QA_CASE_SEQ_MAX}`,
    });
  });

  it('QA-로 시작하지만 번호가 아니면 형식 오류다', () => {
    expect(parseQaCaseKey('QA-0')).toEqual({ kind: 'invalid' });
    expect(parseQaCaseKey('QA-03')).toEqual({ kind: 'invalid' });
    expect(parseQaCaseKey('QA-abc')).toEqual({ kind: 'invalid' });
    expect(parseQaCaseKey(`QA-${QA_CASE_SEQ_MAX + 1}`)).toEqual({
      kind: 'invalid',
    });
  });

  it('QA 번호가 아니면 다른 하위 경로다', () => {
    expect(parseQaCaseKey('bugs')).toEqual({ kind: 'other' });
  });
});
