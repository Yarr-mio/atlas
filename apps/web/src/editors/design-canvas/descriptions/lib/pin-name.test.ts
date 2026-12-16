import {
  ensureSchemaVersion,
  selectScreenNodes,
  updateScreenNode,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { pinName } from '@/editors/design-canvas/descriptions/lib/pin-name';
import { addNode } from '@/editors/design-canvas/testing/add-node';

const RECT = { x: 0, y: 0, width: 390, height: 844 };

function frameOf(name: string, screenId?: string) {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const id = addNode(doc, { type: 'frame', parent: null, rect: RECT, name });
  if (screenId) {
    updateScreenNode(doc, id, { screenId });
  }
  return selectScreenNodes(doc).find((node) => node.id === id);
}

describe('번호 핀 접근성 이름', () => {
  it('화면 ID · 이름을 앞에 붙인다', () => {
    expect(pinName(frameOf('공고 목록', 'AL-01'), 1)).toBe(
      'AL-01 공고 목록 · 번호 핀 01',
    );
  });

  it('화면 ID가 없으면 이름만, 이름도 없으면 종류 이름', () => {
    expect(pinName(frameOf('저장함'), 12)).toBe('저장함 · 번호 핀 12');
    expect(pinName(frameOf(''), 2)).toBe('프레임 · 번호 핀 02');
  });

  it('프레임 밖 요소의 핀은 "프레임 밖"', () => {
    expect(pinName(undefined, 1)).toBe('프레임 밖 · 번호 핀 01');
  });
});
