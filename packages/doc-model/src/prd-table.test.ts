import { PrdDocumentContent } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument, toDocumentJson } from './json.ts';
import {
  addPrdRow,
  deletePrdRow,
  nextFrCode,
  selectPrdTable,
  setPrdCell,
} from './prd-table.ts';
import { projectDocument } from './projection.ts';
import { seedPrd } from './prd.ts';
import { ensureSchemaVersion } from './structure.ts';
import { updateItem } from './commands.ts';

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function codes(doc: Y.Doc): string[] {
  return selectPrdTable(doc, 'functional').map((row) => row.cells.code);
}

describe('FR 다음 번호 (PRD-8)', () => {
  it('FR-01부터 쓰지 않은 가장 작은 번호를 두 자리로 붙인다', () => {
    expect(nextFrCode([])).toBe('FR-01');
    expect(nextFrCode(['FR-01', 'FR-02'])).toBe('FR-03');
    expect(nextFrCode(['FR-01', 'FR-03'])).toBe('FR-02');
    expect(nextFrCode(['FR-1', ' FR-02 ', '기타', ''])).toBe('FR-03');
    expect(
      nextFrCode(Array.from({ length: 99 }, (_, i) => `FR-${i + 1}`)),
    ).toBe('FR-100');
  });

  it('요구사항을 더하면 번호가 이어지고, 지운 번호는 다음에 다시 쓴다', () => {
    const doc = newDoc();
    const first = addPrdRow(doc, 'functional');
    addPrdRow(doc, 'functional');
    expect(codes(doc)).toEqual(['FR-01', 'FR-02']);
    deletePrdRow(doc, first);
    addPrdRow(doc, 'functional');
    expect(codes(doc)).toEqual(['FR-02', 'FR-01']);
    addPrdRow(doc, 'functional');
    expect(codes(doc)).toEqual(['FR-02', 'FR-01', 'FR-03']);
  });

  it('사용자 · 리스크 행에는 번호가 없다', () => {
    const doc = newDoc();
    addPrdRow(doc, 'users');
    addPrdRow(doc, 'risks');
    expect(selectPrdTable(doc, 'users')).toEqual([
      expect.objectContaining({
        cells: { userType: '', description: '', needs: '' },
      }),
    ]);
    expect(codes(doc)).toEqual([]);
  });
});

describe('표 칸 · 행 삭제 (PRD-9 · PRD-10)', () => {
  it('칸을 고치고, 다른 표의 칸 · 없는 행은 고치지 않는다', () => {
    const doc = newDoc();
    const user = addPrdRow(doc, 'users');
    expect(setPrdCell(doc, { rowId: user, column: 'needs' }, '빠른 저장')).toBe(
      true,
    );
    expect(setPrdCell(doc, { rowId: user, column: 'priority' }, 'P0')).toBe(
      false,
    );
    expect(
      setPrdCell(doc, { rowId: crypto.randomUUID(), column: 'needs' }, 'x'),
    ).toBe(false);
    expect(selectPrdTable(doc, 'users')[0]?.cells.needs).toBe('빠른 저장');
  });

  it('행을 지우면 그 표에서 빠지고 실행 취소로 살아난다', () => {
    const doc = newDoc();
    const origin = Symbol('me');
    const undo = new Y.UndoManager(doc.getMap('items'), {
      trackedOrigins: new Set([origin]),
    });
    const risk = addPrdRow(doc, 'risks');
    undo.stopCapturing();
    expect(deletePrdRow(doc, risk, origin)).toBe(true);
    expect(selectPrdTable(doc, 'risks')).toEqual([]);
    expect(deletePrdRow(doc, risk, origin)).toBe(false);
    undo.undo();
    expect(selectPrdTable(doc, 'risks').map((row) => row.id)).toEqual([risk]);
  });
});

describe('저장 검증 · 투영 (S-6 · S-3)', () => {
  it('PRD 문서에서 표 행 칸이 글자가 아니면 저장 검증에 걸린다', () => {
    const doc = newDoc();
    seedPrd(doc, {});
    const fr = addPrdRow(doc, 'functional');
    expect(checkDocument(doc, 'prd').ok).toBe(true);
    updateItem(doc, fr, { title: 1 });
    const check = checkDocument(doc, 'prd');
    expect(check.ok).toBe(false);
    expect(!check.ok && check.paths.some((path) => path.includes(fr))).toBe(
      true,
    );
  });

  it('표 행 JSON은 PRD 저장 모양을 통과한다', () => {
    const doc = newDoc();
    const fr = addPrdRow(doc, 'functional');
    setPrdCell(doc, { rowId: fr, column: 'title' }, '공고 저장');
    addPrdRow(doc, 'users');
    addPrdRow(doc, 'risks');
    expect(PrdDocumentContent.safeParse(toDocumentJson(doc)).success).toBe(
      true,
    );
  });

  it('FR 행만 requirement anchor로, 코드는 ID 칸 · 이름은 기능 칸이다', () => {
    const doc = newDoc();
    const fr = addPrdRow(doc, 'functional');
    setPrdCell(doc, { rowId: fr, column: 'title' }, '공고 저장');
    addPrdRow(doc, 'users');
    addPrdRow(doc, 'risks');
    const check = checkDocument(doc, 'prd');
    if (!check.ok) {
      throw new Error(check.paths.join(','));
    }
    expect(projectDocument(check.content, 'prd').anchors).toEqual([
      expect.objectContaining({
        itemKey: fr,
        kind: 'requirement',
        label: '공고 저장',
        code: 'FR-01',
        deleted: false,
      }),
    ]);
  });
});
