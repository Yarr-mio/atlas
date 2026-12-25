import type { QaTcColumn, QaTcContent, QaTcRow } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  checkQaTcDoc,
  defaultQaTcContent,
  encodeQaTcDoc,
  projectQaTc,
  qaTcBlockerCondition,
  qaTcDocFromContent,
  qaTcDocFromState,
  qaTcRemovableDefaultSheet,
  setQaTcRowBlocker,
} from './index.ts';
import { itemsOf } from './structure.ts';

const SHEET = '00000000-0000-4000-8000-000000000001';
const FIRST = '00000000-0000-4000-8000-000000000011';
const SECOND = '00000000-0000-4000-8000-000000000012';
const IPHONE = '00000000-0000-4000-8000-000000000013';
const COLUMNS: QaTcColumn[] = [
  { id: FIRST, label: '', title: '1차', type: 'status' },
  { id: SECOND, label: '', title: '2차', type: 'status' },
  { id: IPHONE, label: '', title: 'iPhone', kind: 'env_result' },
];

function row(extra: Partial<QaTcRow> = {}): QaTcRow {
  return {
    id: crypto.randomUUID(),
    name: '',
    result: null,
    note: '',
    cells: {},
    blocker: true,
    ...extra,
  };
}

function content(rows: QaTcRow[]): QaTcContent {
  return { sheets: [{ id: SHEET, name: '시트1', columns: COLUMNS, rows }] };
}

describe('배포 차단 TC 조건', () => {
  it('표시한 TC가 없으면 미충족이다', () => {
    expect(
      qaTcBlockerCondition(
        content([row({ blocker: undefined, result: 'pass' })]),
      ),
    ).toEqual({ met: false, passed: 0, total: 0, remaining: [] });
  });

  it('표시한 TC만 세고 모두 통과하면 충족이다', () => {
    expect(
      qaTcBlockerCondition(
        content([
          row({ result: 'pass' }),
          row({ cells: { [IPHONE]: '성공' } }),
          row({ blocker: undefined, result: 'fail' }),
        ]),
      ),
    ).toEqual({ met: true, passed: 2, total: 2, remaining: [] });
  });

  it.each([
    [{ result: 'fail' as const }, 'fail'],
    [{ cells: { [FIRST]: 'pass', [IPHONE]: '실패' } }, 'fail'],
    [{ cells: { [FIRST]: 'pass', [IPHONE]: '진행 중' } }, 'in_progress'],
    [{}, 'not_run'],
    [{ cells: { [FIRST]: 'pass', [SECOND]: 'fail' } }, 'fail'],
  ])('%o은 남은 TC로 %s를 돌려준다', (extra, state) => {
    expect(qaTcBlockerCondition(content([row(extra)]))).toEqual({
      met: false,
      passed: 0,
      total: 1,
      remaining: [{ key: 'TC-01', state }],
    });
  });

  it('1차에 실패해도 2차에 통과하면 통과로 본다', () => {
    const cells = { [FIRST]: 'fail', [SECOND]: 'pass' };
    expect(qaTcBlockerCondition(content([row({ cells })])).met).toBe(true);
  });

  it('2차 열이 비어 있으면 1차 결과를 본다', () => {
    const cells = { [FIRST]: 'fail', [SECOND]: 'todo' };
    expect(
      qaTcBlockerCondition(content([row({ name: ' TC7 ', cells })])).remaining,
    ).toEqual([{ key: 'TC7', state: 'fail' }]);
  });
});

describe('배포 차단 표시 저장', () => {
  it('켜고 끄며 저장과 변환을 거쳐도 남는다', () => {
    const target = row({ blocker: undefined });
    const doc = qaTcDocFromContent(content([target]));
    const blocker = () => projectQaTc(doc).sheets[0]?.rows[0]?.blocker;
    expect(blocker()).toBeUndefined();

    setQaTcRowBlocker(doc, { sheetId: SHEET, rowId: target.id, blocker: true });
    expect(blocker()).toBe(true);
    expect(checkQaTcDoc(doc).ok).toBe(true);
    const stored = projectQaTc(qaTcDocFromState(encodeQaTcDoc(doc)));
    expect(projectQaTc(qaTcDocFromContent(stored))).toEqual(stored);
    expect(stored.sheets[0]?.rows[0]?.blocker).toBe(true);

    setQaTcRowBlocker(doc, {
      sheetId: SHEET,
      rowId: target.id,
      blocker: false,
    });
    expect(blocker()).toBeUndefined();
  });

  it('참거짓이 아닌 값은 저장을 거절한다', () => {
    const target = row();
    const doc = qaTcDocFromContent(content([target]));
    itemsOf(doc).get(target.id)?.set('blocker', 'yes');
    expect(checkQaTcDoc(doc).ok).toBe(false);
  });

  it('표시한 기본 시트는 xlsx를 가져올 때 지우지 않는다', () => {
    const blank = defaultQaTcContent();
    const sheet = blank.sheets[0]!;
    expect(qaTcRemovableDefaultSheet(blank, sheet.id)).toBe(sheet.id);
    sheet.rows[0]!.blocker = true;
    expect(qaTcRemovableDefaultSheet(blank, sheet.id)).toBeNull();
  });
});
