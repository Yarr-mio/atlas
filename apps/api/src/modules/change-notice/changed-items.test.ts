import {
  addPolicyRow,
  addPolicyTable,
  addPrdRow,
  addScreenDescription,
  addScreenNode,
  deletePolicyRows,
  deletePrdRow,
  deleteScreenNodes,
  devDocTarget,
  ensureSchemaVersion,
  linkItems,
  moveItem,
  setPrdCell,
  setScreenNodeRect,
  unlinkItems,
  updateItem,
  updateScreenNode,
} from '@polaris/doc-model';
import type { DocumentContent, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { changedItems } from '@/modules/change-notice/changed-items.ts';
import { stateContent } from '@/modules/version/state-content.ts';

const FRAME = { x: 0, y: 0, width: 390, height: 844 };
const BOX = { x: 24, y: 612, width: 292, height: 44 };

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function addFr(doc: Y.Doc, title: string): string {
  const id = addPrdRow(doc, 'functional');
  setPrdCell(doc, { rowId: id, column: 'title' }, title);
  return id;
}

/** 지금 내용을 찍고, edit으로 고친 뒤 견준다 */
function changesAfter(
  doc: Y.Doc,
  documentType: PlanningKind,
  edit: () => void,
) {
  const snap = (): DocumentContent =>
    stateContent(Y.encodeStateAsUpdate(doc), documentType);
  const before = snap();
  edit();
  return changedItems({ before, after: snap(), documentType });
}

describe('바뀐 FR · 화면 (CD-20)', () => {
  it('첫 태그는 살아 있는 모든 FR이고 연결된 개발 문서가 함께 온다', () => {
    const doc = newDoc();
    const [a, b, gone] = [
      addFr(doc, '저장'),
      addFr(doc, '검색'),
      addFr(doc, 'X'),
    ];
    deletePrdRow(doc, gone);
    const devDoc = randomUUID();
    linkItems(doc, { source: a, ...devDocTarget(devDoc) });
    linkItems(doc, { source: a, ...devDocTarget(devDoc) });
    const result = changedItems({
      before: null,
      after: stateContent(Y.encodeStateAsUpdate(doc), 'prd'),
      documentType: 'prd',
    });
    expect(result).toEqual({
      items: [
        { itemKey: a, devDocIds: [devDoc], itemRefs: [] },
        { itemKey: b, devDocIds: [], itemRefs: [] },
      ],
      policyKeys: [],
      policyTargets: [],
    });
  });

  it('고친 FR만 온다. 순서만 바꾼 FR · 고치지 않은 FR · 표 밖의 행은 없다', () => {
    const doc = newDoc();
    const [edited, moved, kept] = [
      addFr(doc, '저장'),
      addFr(doc, '검색'),
      addFr(doc, '공유'),
    ];
    const risk = addPrdRow(doc, 'risks');
    const { items } = changesAfter(doc, 'prd', () => {
      setPrdCell(doc, { rowId: edited, column: 'detail' }, '중복 저장 막기');
      moveItem(doc, moved, { after: kept });
      setPrdCell(doc, { rowId: risk, column: 'risk' }, '일정');
    });
    expect(items.map(({ itemKey }) => itemKey)).toEqual([edited]);
  });

  it('연결만 바꾼 FR은 바뀐 것이 아니다', () => {
    const doc = newDoc();
    const fr = addFr(doc, '저장');
    const { items } = changesAfter(doc, 'prd', () => {
      linkItems(doc, { source: fr, ...devDocTarget(randomUUID()) });
    });
    expect(items).toEqual([]);
  });

  it('연결은 태그하는 문서에서 읽는다: 그 사이 푼 연결은 없고 새로 단 연결은 있다', () => {
    const doc = newDoc();
    const fr = addFr(doc, '저장');
    const [unlinked, linked] = [randomUUID(), randomUUID()];
    linkItems(doc, { source: fr, ...devDocTarget(unlinked) });
    const { items } = changesAfter(doc, 'prd', () => {
      setPrdCell(doc, { rowId: fr, column: 'title' }, '저장 2');
      unlinkItems(doc, { source: fr, ...devDocTarget(unlinked) });
      linkItems(doc, { source: fr, ...devDocTarget(linked) });
    });
    expect(items).toEqual([{ itemKey: fr, devDocIds: [linked], itemRefs: [] }]);
  });

  it('지운 FR과, 복원으로 문서에서 아예 사라진 FR도 연결과 함께 온다', () => {
    const doc = newDoc();
    const older = stateContent(Y.encodeStateAsUpdate(doc), 'prd');
    const fr = addFr(doc, '저장');
    const devDoc = randomUUID();
    linkItems(doc, { source: fr, ...devDocTarget(devDoc) });
    const newer = stateContent(Y.encodeStateAsUpdate(doc), 'prd');
    const expected = [{ itemKey: fr, devDocIds: [devDoc], itemRefs: [] }];
    expect(
      changedItems({ before: newer, after: older, documentType: 'prd' }).items,
    ).toEqual(expected);
    expect(changesAfter(doc, 'prd', () => deletePrdRow(doc, fr)).items).toEqual(
      expected,
    );
  });
});

describe('바뀐 화면 (CD-20)', () => {
  function screens() {
    const doc = newDoc();
    const add = (parent: string | null, name: string, rect = BOX): string => {
      const id = addScreenNode(doc, { type: 'frame', parent, rect, name });
      if (id === null) {
        throw new Error('프레임을 만들지 못했다');
      }
      return id;
    };
    const list = add(null, '공고 목록', FRAME);
    const button = add(list, '저장 버튼');
    const detail = add(null, '공고 상세', { ...FRAME, x: 500 });
    return { doc, list, button, detail };
  }

  it('화면 안 요소 · 설명이 바뀌면 그 화면 하나로 온다', () => {
    const { doc, list, button } = screens();
    const devDoc = randomUUID();
    linkItems(doc, { source: list, ...devDocTarget(devDoc) });
    const { items } = changesAfter(doc, 'screens', () => {
      updateScreenNode(doc, button, { name: '담기 버튼' });
      addScreenDescription(doc, button, { title: '담기', body: '' });
    });
    expect(items).toEqual([
      { itemKey: list, devDocIds: [devDoc], itemRefs: [] },
    ]);
  });

  it('요소를 지워도 화면이 바뀐 것이고, 배치만 바꾸면 아니다', () => {
    const { doc, list, button, detail } = screens();
    expect(
      changesAfter(doc, 'screens', () => deleteScreenNodes(doc, [button]))
        .items,
    ).toEqual([{ itemKey: list, devDocIds: [], itemRefs: [] }]);
    expect(
      changesAfter(doc, 'screens', () =>
        setScreenNodeRect(doc, detail, { ...FRAME, x: 900 }),
      ).items,
    ).toEqual([]);
  });

  it('숨김 칸(클릭 대상)만 바뀐 화면은 알리지 않는다', () => {
    const { doc, button, detail } = screens();
    expect(
      changesAfter(doc, 'screens', () =>
        updateItem(doc, button, { clickTarget: detail }),
      ).items,
    ).toEqual([]);
  });
});

describe('바뀐 정책 (CD-20)', () => {
  it('정책 행과 거기서 나간 기획 연결을 준다. 지운 정책은 지우기 전 연결도 본다', () => {
    const doc = newDoc();
    const { tableId } = addPolicyTable(doc, { title: '저장', at: BOX });
    const [changed, deleted, kept] = [1, 2, 3].map(() => {
      const id = addPolicyRow(doc, tableId);
      if (id === null) {
        throw new Error('정책 행을 만들지 못했다');
      }
      return id;
    }) as [string, string, string];
    const prd = randomUUID();
    const [frA, frB, frC] = [randomUUID(), randomUUID(), randomUUID()];
    for (const [source, targetItem] of [
      [changed, frA],
      [deleted, frB],
      [kept, frC],
    ] as const) {
      linkItems(doc, { source, targetDocument: prd, targetItem });
    }
    const result = changesAfter(doc, 'policy', () => {
      updateItem(doc, changed, { 'cell:x': '7일' });
      deletePolicyRows(doc, [deleted]);
    });
    expect(result.items).toEqual([]);
    expect([...result.policyKeys].sort()).toEqual([changed, deleted].sort());
    expect(new Set(result.policyTargets.map(({ itemKey }) => itemKey))).toEqual(
      new Set([frA, frB]),
    );
  });
});
