import { describe, expect, it } from 'vitest';
import { deleteScreenNodes } from './screens-commands.ts';
import { selectScreenAnchorKinds } from './screens-links.ts';
import { ORIGIN, setup } from './screens-test-fixture.ts';

describe('화면 설계 연결 대상 유형 (IA-10 · FL-12)', () => {
  it('최상위 프레임은 화면, 이름 붙인 요소는 화면 요소, 이름 없는 요소는 빠진다', () => {
    const { doc, frameA, button, title, frameB } = setup();
    const kinds = selectScreenAnchorKinds(doc);
    expect(kinds.get(frameA)).toBe('screen');
    expect(kinds.get(frameB)).toBe('screen');
    expect(kinds.get(button)).toBe('screen_element');
    expect(kinds.has(title)).toBe(false);
  });

  it('지운 화면 · 요소도 지울 때 모양으로 남는다', () => {
    const { doc, frameA, button } = setup();
    deleteScreenNodes(doc, [frameA], ORIGIN);
    const kinds = selectScreenAnchorKinds(doc);
    expect(kinds.get(frameA)).toBe('screen');
    expect(kinds.get(button)).toBe('screen_element');
  });
});
