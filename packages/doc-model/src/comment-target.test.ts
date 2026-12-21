import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { insertItem } from './commands.ts';
import { commentItemLabel, commentSectionLabel } from './comment-target.ts';
import { addPrdRow, setPrdCell } from './prd-table.ts';
import { prdSectionBody, seedPrd, selectPrdSections } from './prd.ts';
import { addScreenNode } from './screens-commands.ts';
import { ensureSchemaVersion } from './structure.ts';

const RECT = { x: 0, y: 0, width: 100, height: 40 };

function prdDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product: 'Atlas', author: '민석', writtenOn: '2026-12-21' });
  return doc;
}

describe('댓글 대상 이름 (CM-4, W10 결정 3+)', () => {
  it('FR 행은 "FR-01 · 기능 이름", 이름이 비면 코드만', () => {
    const doc = prdDoc();
    const row = addPrdRow(doc, 'functional');
    expect(commentItemLabel(doc, row)).toBe('FR-01');
    setPrdCell(doc, { rowId: row, column: 'title' }, '공고 저장');
    expect(commentItemLabel(doc, row)).toBe('FR-01 · 공고 저장');
  });

  it('캔버스 요소는 이름, 이름 없는 디자인 요소는 종류 이름', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const frame = addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: RECT,
      name: '로그인',
    });
    const shape = addScreenNode(doc, {
      type: 'rectangle',
      parent: null,
      rect: RECT,
    });
    expect(frame && commentItemLabel(doc, frame)).toBe('로그인');
    expect(shape && commentItemLabel(doc, shape)).toBe('사각형');
  });

  it('IA · 흐름 항목은 제목, 없는 항목은 null', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const id = crypto.randomUUID();
    insertItem(doc, { id, fields: { type: 'ia_node', title: '홈' } });
    expect(commentItemLabel(doc, id)).toBe('홈');
    expect(commentItemLabel(doc, crypto.randomUUID())).toBeNull();
  });

  it('블록 위치는 그 블록이 든 절 제목 "N. 제목"', () => {
    const doc = prdDoc();
    const [first, second] = selectPrdSections(doc);
    const body = second && prdSectionBody(doc, second.id);
    expect(first && body).toBeTruthy();
    if (!body || !second) {
      return;
    }
    body.insert(0, [new Y.XmlElement('paragraph')]);
    const position = Y.createRelativePositionFromTypeIndex(body, 0);
    expect(commentSectionLabel(doc, position)).toBe(
      `${second.number}. ${second.title}`,
    );
  });
});
