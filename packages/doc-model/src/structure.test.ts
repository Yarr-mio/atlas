import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  byPos,
  isLive,
  ItemKey,
  type ItemMap,
  itemsOf,
  numberAt,
} from './structure.ts';

const KEY = 'value';
const FALLBACK = 7;

function itemWith(fields: Record<string, unknown>): ItemMap {
  const doc = new Y.Doc();
  const item: ItemMap = new Y.Map();
  itemsOf(doc).set('item', item);
  for (const [key, value] of Object.entries(fields)) {
    (item as Y.Map<unknown>).set(key, value);
  }
  return item;
}

describe('numberAt', () => {
  it('유한한 숫자는 그대로, 0도 값으로 읽는다', () => {
    expect(numberAt(itemWith({ [KEY]: 12.5 }), KEY)).toBe(12.5);
    expect(numberAt(itemWith({ [KEY]: 0 }), KEY, FALLBACK)).toBe(0);
    expect(numberAt(itemWith({ [KEY]: -3 }), KEY, FALLBACK)).toBe(-3);
  });

  it('없으면 fallback, fallback이 없으면 undefined', () => {
    expect(numberAt(itemWith({}), KEY)).toBeUndefined();
    expect(numberAt(itemWith({}), KEY, FALLBACK)).toBe(FALLBACK);
  });

  it('NaN · 무한대 · 숫자가 아닌 값은 없는 것으로 본다', () => {
    for (const value of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '3',
      true,
      null,
    ]) {
      expect(numberAt(itemWith({ [KEY]: value }), KEY)).toBeUndefined();
      expect(numberAt(itemWith({ [KEY]: value }), KEY, FALLBACK)).toBe(
        FALLBACK,
      );
    }
  });
});

describe('isLive', () => {
  it('지움 표시가 true일 때만 지운 항목이다', () => {
    expect(isLive(itemWith({}))).toBe(true);
    expect(isLive(itemWith({ [ItemKey.Deleted]: false }))).toBe(true);
    expect(isLive(itemWith({ [ItemKey.Deleted]: true }))).toBe(false);
  });
});

describe('byPos', () => {
  it('pos 순, 같은 pos는 id 순, 같은 id는 0', () => {
    expect(byPos({ id: 'b', pos: 'a0' }, { id: 'a', pos: 'a1' })).toBe(-1);
    expect(byPos({ id: 'a', pos: 'a1' }, { id: 'b', pos: 'a0' })).toBe(1);
    expect(byPos({ id: 'a', pos: 'a0' }, { id: 'b', pos: 'a0' })).toBe(-1);
    expect(byPos({ id: 'b', pos: 'a0' }, { id: 'a', pos: 'a0' })).toBe(1);
    expect(byPos({ id: 'a', pos: 'a0' }, { id: 'a', pos: 'a0' })).toBe(0);
  });
});
