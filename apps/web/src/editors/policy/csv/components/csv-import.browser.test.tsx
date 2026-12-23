import {
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
  policyCellBody,
  type PolicyTableView,
  selectPolicySummary,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy';
import {
  CSV_MAX_BYTES,
  CSV_TOO_LARGE_MESSAGE,
} from '@/editors/policy/csv/lib/csv-config';
import { useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { teammateOf } from '@/shared/testing/teammate-doc';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
const MEBIBYTE = 1024 * 1024;
const OVERSIZED_MEBIBYTES = 9;

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} style={BOX}>
      <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function tableOf(doc: Y.Doc, id: string): PolicyTableView {
  const table = selectPolicyTable(doc, id);
  if (!table) {
    throw new Error('표가 없다');
  }
  return table;
}

/** 표 `회원`: A-1 가입 · A-2 탈퇴(실행 취소 대상이 아니게 origin 없이) */
function docWithMembers() {
  const doc = newDoc();
  const { tableId, rowId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  const secondRowId = addPolicyRow(doc, tableId);
  const [code, name] = tableOf(doc, tableId).columns;
  const cells = [
    [rowId, 'A-1', '가입'],
    [secondRowId, 'A-2', '탈퇴'],
  ] as const;
  for (const [row, codeValue, nameValue] of cells) {
    setPolicyCell(doc, { rowId: row!, columnId: code!.id }, codeValue);
    setPolicyCell(doc, { rowId: row!, columnId: name!.id }, nameValue);
  }
  return { doc, tableId };
}

const csvFile = (text: string, name = '정책.csv') =>
  new File([text], name, { type: 'text/csv' });

const namesOf = (table: PolicyTableView) => {
  const [code, name] = table.columns;
  return table.rows.map(
    (row) => `${row.cells[code!.id] ?? ''}:${row.cells[name!.id] ?? ''}`,
  );
};

describe('CSV 가져오기(POL-10)', () => {
  useViewport(VIEWPORT);

  it('미리보기에서 겹침 · 잘못된 행을 가르고, 하나는 건너뛰고 하나는 덮어쓴다. ⌘Z 한 번에 되돌린다(AC-PE-15)', async () => {
    const { doc, tableId } = docWithMembers();
    const screen = await render(<Editor doc={doc} />);
    const toolbar = screen.getByRole('toolbar', { name: '캔버스 도구' });
    await expect
      .element(toolbar.getByRole('button', { name: 'CSV 가져오기' }))
      .toBeEnabled();

    await userEvent.upload(
      screen.getByLabelText('CSV 파일'),
      csvFile(
        '정책 코드,정책명\nA-1,덮어쓴 가입\nA-2,건너뛸 탈퇴\n,\nA-3,휴면\n',
      ),
    );
    const dialog = screen.getByRole('dialog', { name: 'CSV 가져오기' });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog.getByText('새 행 3')).toBeVisible();

    await dialog.getByRole('combobox', { name: '가져올 표' }).click();
    await screen.getByRole('option', { name: '회원' }).click();
    await expect.element(dialog.getByText('새 행 1')).toBeVisible();
    await expect.element(dialog.getByText('코드 겹침 2')).toBeVisible();
    await expect.element(dialog.getByText('잘못된 행 1')).toBeVisible();
    await expect.element(dialog.getByText('빈 행')).toBeVisible();
    await expect
      .element(dialog.getByRole('combobox', { name: '2행 처리' }))
      .toHaveTextContent('건너뛰기');
    await dialog.getByRole('combobox', { name: '1행 처리' }).click();
    await screen.getByRole('option', { name: '덮어쓰기' }).click();

    await dialog.getByRole('button', { name: '가져오기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(namesOf(tableOf(doc, tableId))).toEqual([
      'A-1:덮어쓴 가입',
      'A-2:탈퇴',
      'A-3:휴면',
    ]);

    await userEvent.keyboard(UNDO_KEYS);
    expect(namesOf(tableOf(doc, tableId))).toEqual(['A-1:가입', 'A-2:탈퇴']);
  });

  it('덮어쓴 셀에 팀원이 이어 쓰면 ⌘Z가 그 글을 지우지 않는다(C-10)', async () => {
    const { doc, tableId } = docWithMembers();
    const theirs = teammateOf(doc);
    const screen = await render(<Editor doc={doc} />);
    await userEvent.upload(
      screen.getByLabelText('CSV 파일'),
      csvFile('정책 코드,정책명\nA-1,덮어쓴 가입\n'),
    );
    const dialog = screen.getByRole('dialog', { name: 'CSV 가져오기' });
    await dialog.getByRole('combobox', { name: '가져올 표' }).click();
    await screen.getByRole('option', { name: '회원' }).click();
    await dialog.getByRole('combobox', { name: '1행 처리' }).click();
    await screen.getByRole('option', { name: '덮어쓰기' }).click();
    await dialog.getByRole('button', { name: '가져오기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    const { columns, rows } = tableOf(theirs, tableId);
    const body = policyCellBody(theirs, {
      rowId: rows[0]!.id,
      columnId: columns[1]!.id,
    });
    const paragraph = new Y.XmlElement('paragraph');
    paragraph.insert(0, [new Y.XmlText('팀원이 이어 씀')]);
    body?.push([paragraph]);
    const cell = screen.getByRole('gridcell', { name: '1행 정책명' });
    const bothTexts = '덮어쓴 가입팀원이 이어 씀';
    await expect.element(cell).toHaveTextContent(bothTexts);

    await userEvent.keyboard(UNDO_KEYS);
    expect(namesOf(tableOf(theirs, tableId))).toEqual([
      'A-1:덮어쓴 가입\n팀원이 이어 씀',
      'A-2:탈퇴',
    ]);
    await expect.element(cell).toHaveTextContent(bothTexts);
  });

  it('9MB CSV는 고를 때 막고 안내하며 문서는 그대로다. 빈 문서 카드에서 새 표로 가져온다(AC-PE-34)', async () => {
    const doc = newDoc();
    const screen = await render(<Editor doc={doc} />);
    await expect
      .element(screen.getByRole('button', { name: 'CSV 가져오기' }))
      .toBeEnabled();

    const oversized = new File(
      [new Uint8Array(OVERSIZED_MEBIBYTES * MEBIBYTE)],
      'big.csv',
      { type: 'text/csv' },
    );
    expect(oversized.size).toBeGreaterThan(CSV_MAX_BYTES);
    await userEvent.upload(screen.getByLabelText('CSV 파일'), oversized);
    await expect.element(screen.getByText(CSV_TOO_LARGE_MESSAGE)).toBeVisible();
    expect(screen.getByRole('dialog').elements()).toHaveLength(0);
    expect(selectPolicySummary(doc)).toMatchObject({
      tableCount: 0,
      rowCount: 0,
    });

    await userEvent.upload(
      screen.getByLabelText('CSV 파일'),
      csvFile('코드,이름\nP-1,가입\n', '회원 정책.csv'),
    );
    await screen.getByRole('button', { name: '가져오기' }).click();
    await expect
      .element(screen.getByText('표 1 · 표 관계 0 · 행 관계 0'))
      .toBeVisible();
    expect(selectPolicySummary(doc)).toMatchObject({
      tableCount: 1,
      rowCount: 1,
    });
  });
});
