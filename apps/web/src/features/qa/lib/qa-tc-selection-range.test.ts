import { defaultQaTcContent } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  containsPoint,
  gridColumns,
  incrementedName,
  QaTcColumnKind,
  rangeBounds,
} from './qa-tc-selection-range';
import { isFillShortcut, undoShortcut } from './qa-tc-shortcuts';

function key(input: {
  key: string;
  code: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  keyCode?: number;
}) {
  const event = {
    key: input.key,
    code: input.code,
    keyCode: input.keyCode ?? 0,
    metaKey: input.metaKey ?? false,
    ctrlKey: input.ctrlKey ?? false,
    shiftKey: input.shiftKey ?? false,
    altKey: false,
  };
  return {
    ...event,
    nativeEvent: { ...event, isComposing: input.isComposing ?? false },
  };
}

describe('TC 범위 선택과 행 이름', () => {
  it('범위 열은 행 이름, 데이터 열, 결과, 비고 순서의 데이터 행이다', () => {
    const sheet = defaultQaTcContent().sheets[0]!;
    expect(gridColumns(sheet).map((column) => column.kind)).toEqual([
      QaTcColumnKind.name,
      QaTcColumnKind.cell,
      QaTcColumnKind.cell,
      QaTcColumnKind.cell,
      QaTcColumnKind.result,
      QaTcColumnKind.note,
    ]);
  });

  it('반대 방향으로 고른 범위도 위쪽과 왼쪽부터 계산한다', () => {
    const range = {
      anchor: { row: 3, col: 4 },
      focus: { row: 1, col: 2 },
    };
    expect(rangeBounds(range)).toEqual({
      top: 1,
      bottom: 3,
      left: 2,
      right: 4,
    });
    expect(containsPoint(range, { row: 2, col: 3 })).toBe(true);
    expect(containsPoint(range, { row: 0, col: 3 })).toBe(false);
  });

  it('끝 번호는 자릿수를 유지하며 늘리고 끝 번호가 없으면 같은 값을 쓴다', () => {
    expect(incrementedName('TC1', 1)).toBe('TC2');
    expect(incrementedName('TC1', 2)).toBe('TC3');
    expect(incrementedName('TC09', 1)).toBe('TC10');
    expect(incrementedName('TC9', 1)).toBe('TC10');
    expect(incrementedName('로그인', 1)).toBe('로그인');
    expect(incrementedName('1차 확인', 1)).toBe('1차 확인');
  });
});

describe('TC 단축키 판별', () => {
  it('metaKey와 ctrlKey의 실행 취소를 각각 인식한다', () => {
    expect(undoShortcut(key({ key: 'z', code: 'KeyZ', metaKey: true }))).toBe(
      'undo',
    );
    expect(undoShortcut(key({ key: 'z', code: 'KeyZ', ctrlKey: true }))).toBe(
      'undo',
    );
    expect(
      undoShortcut(
        key({ key: 'Z', code: 'KeyZ', metaKey: true, shiftKey: true }),
      ),
    ).toBe('redo');
    expect(
      undoShortcut(
        key({ key: 'Z', code: 'KeyZ', ctrlKey: true, shiftKey: true }),
      ),
    ).toBe('redo');
  });

  it('한글 자판의 키 값에서도 event.code로 실행 취소와 복제를 인식한다', () => {
    expect(undoShortcut(key({ key: 'ㅋ', code: 'KeyZ', metaKey: true }))).toBe(
      'undo',
    );
    expect(
      undoShortcut(
        key({ key: 'ㅋ', code: 'KeyZ', ctrlKey: true, shiftKey: true }),
      ),
    ).toBe('redo');
    expect(undoShortcut(key({ key: 'ㅛ', code: 'KeyY', ctrlKey: true }))).toBe(
      'redo',
    );
    expect(undoShortcut(key({ key: 'y', code: 'KeyY', ctrlKey: true }))).toBe(
      'redo',
    );
    expect(
      isFillShortcut(key({ key: 'ㅇ', code: 'KeyD', metaKey: true })),
    ).toBe(true);
    expect(
      isFillShortcut(key({ key: 'ㅇ', code: 'KeyD', ctrlKey: true })),
    ).toBe(true);
  });

  it('한글 조합 중이거나 수정 키가 없으면 실행 취소로 보지 않는다', () => {
    expect(
      undoShortcut(
        key({ key: 'z', code: 'KeyZ', metaKey: true, isComposing: true }),
      ),
    ).toBeNull();
    expect(undoShortcut(key({ key: 'z', code: 'KeyZ' }))).toBeNull();
    expect(isFillShortcut(key({ key: 'd', code: 'KeyD' }))).toBe(false);
  });
});
