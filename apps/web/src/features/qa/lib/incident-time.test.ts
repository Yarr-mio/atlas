import type { QaIncidentTimeFormat } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  formatIncidentTime,
  type TypedText,
} from '@/features/qa/lib/incident-time';

const ERASE = '<';
const EMPTY: TypedText = { text: '', caret: 0 };

/** 한 글자씩 치거나 지움, 지우기는 `<` */
function type(
  format: QaIncidentTimeFormat,
  keys: string,
  from: TypedText = EMPTY,
): TypedText {
  return [...keys].reduce((at, key) => {
    const erase = key === ERASE;
    const start = at.text.slice(0, erase ? at.caret - 1 : at.caret);
    const head = erase ? start : start + key;
    return formatIncidentTime(format, at.text, {
      text: head + at.text.slice(at.caret),
      caret: head.length,
    });
  }, from);
}

describe('발생과 복구 시각', () => {
  it.each([
    ['2026', '2026'],
    ['20261', '2026-1'],
    ['202612251', '2026-12-25 1'],
    ['202612251400', '2026-12-25 14:00'],
    ['2026122514001430', '2026-12-25 14:00 ~ 14:30 (총 30분)'],
    ['2026122523500010', '2026-12-25 23:50 ~ 00:10 (총 20분)'],
    ['2026-12-25 14:00 ~ 14:30', '2026-12-25 14:00 ~ 14:30 (총 30분)'],
    ['20261225140014305', '2026-12-25 14:00 ~ 14:30 (총 30분)'],
    ['2026122514009930', '2026-12-25 14:00 ~ 99:30'],
    ['장애', ''],
  ])('%s 입력은 %s가 된다', (keys, text) => {
    expect(type('period', keys)).toEqual({ text, caret: text.length });
  });

  it('끝에서 지우면 총 시간을 건너뛰고 숫자를 하나씩 지운다', () => {
    const full = type('period', '2026122514001430');
    expect(type('period', '<', full).text).toBe('2026-12-25 14:00 ~ 14:3');
    expect(type('period', '<'.repeat(16), full).text).toBe('');
  });

  it('가운데를 고쳐도 커서가 그 자리에 있다', () => {
    const full = type('period', '2026122514001430');
    const caret = '2026-12-25 14:'.length;
    expect(type('period', '<', { ...full, caret })).toEqual({
      text: '2026-12-25 10:01 ~ 43:0',
      caret: '2026-12-25 1'.length,
    });
  });
});

describe('회고 일시와 참석자', () => {
  it('일시를 다 치면 구분 글자를 넣고 뒤에는 글을 그대로 쓴다', () => {
    expect(type('datetime', '202612251400').text).toBe('2026-12-25 14:00 / ');
    const text = '2026-12-25 14:00 / 하늘, 민석 2명';
    expect(type('datetime', '202612251400하늘, 민석 2명')).toEqual({
      text,
      caret: text.length,
    });
  });

  it('참석자를 다 지운 뒤 더 지우면 일시의 숫자를 지운다', () => {
    const typed = type('datetime', '202612251400하');
    expect(type('datetime', '<', typed).text).toBe('2026-12-25 14:00 / ');
    expect(type('datetime', '<<', typed).text).toBe('2026-12-25 14:0');
  });

  it('참석자가 있어도 일시만 고칠 수 있다', () => {
    const text = '2026-12-25 14:00 / 하늘';
    const caret = '2026-12-25 14:00'.length;
    expect(type('datetime', '<', { text, caret })).toEqual({
      text: '2026-12-25 14:0 / 하늘',
      caret: caret - 1,
    });
    expect(type('datetime', '<5', { text, caret }).text).toBe(
      '2026-12-25 14:05 / 하늘',
    );
  });

  it('일시 없이 글만 써도 된다', () => {
    expect(type('datetime', '하늘').text).toBe('하늘');
  });
});
