import { describe, expect, it } from 'vitest';
import { type CellTextChange, onCellTextChange } from './cell-text-changes.ts';
import { addEnvironment, updateEnvironment } from './environment-commands.ts';
import {
  idOf,
  merge,
  newDoc,
  ORIGIN,
  peerOf,
  undoOf,
} from './fixed-doc-test-fixture.ts';

function setup() {
  const doc = newDoc();
  const prod = idOf(addEnvironment(doc, { name: 'prod' }));
  const heard: (readonly CellTextChange[])[] = [];
  const stop = onCellTextChange(doc, ORIGIN, (mine) => heard.push(mine));
  return { doc, prod, heard, stop };
}

describe('onCellTextChange', () => {
  it('내가 고친 칸과 새로 더한 항목의 글 칸을 알린다', () => {
    const { doc, prod, heard } = setup();
    updateEnvironment(doc, prod, { deployMethod: '수동' }, ORIGIN);
    expect(heard).toEqual([
      [{ itemId: prod, key: 'deployMethod', before: '', after: '수동' }],
    ]);
    const dev = idOf(addEnvironment(doc, { name: 'dev' }, {}, ORIGIN));
    expect(heard.at(-1)).toContainEqual({
      itemId: dev,
      key: 'name',
      before: '',
      after: 'dev',
    });
  });

  it('팀원의 변경과 ⌘Z는 빈 목록으로 알린다', () => {
    const { doc, prod, heard } = setup();
    const undo = undoOf(doc);
    updateEnvironment(doc, prod, { deployMethod: '수동' }, ORIGIN);
    undo.undo();
    expect(heard.at(-1)).toEqual([]);
    const peer = peerOf(doc);
    updateEnvironment(peer, prod, { deployMethod: '자동' }, ORIGIN);
    merge(doc, peer);
    expect(heard).toHaveLength(3);
    expect(heard.at(-1)).toEqual([]);
  });

  it('멈추면 더 알리지 않는다', () => {
    const { doc, prod, heard, stop } = setup();
    stop();
    updateEnvironment(doc, prod, { deployMethod: '수동' }, ORIGIN);
    expect(heard).toEqual([]);
  });
});
