import { randomUUID } from 'node:crypto';
import {
  addQaTcSheet,
  encodeQaTcDoc,
  projectQaTc,
  qaTcDocFromState,
  QaTcHistoryTarget,
  setQaTcCell,
} from '@polaris/doc-model';
import {
  QA_TC_SHEET_LIMIT,
  qaTcCollabName,
  qaTcRejectedUploadPath,
  type QaTcRejectedChangeList,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { connect, waitFor } from './support/collab-client.ts';
import { callQa } from './support/qa-case-fixture.ts';
import {
  createWorkbook,
  newCase,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';

const STORE_TIMEOUT_MS = 30_000;
const OTHER_VALUE = '사용자 B의 미전송 셀 값';
const c = useQaTcContext();

function addExcessSheet(
  doc: Y.Doc,
  ids: { sheetId: string; columnId: string; rowId: string },
): void {
  doc.transact(() => {
    const items = doc.getMap<Y.Map<string>>('items');
    const sheet = new Y.Map<string>();
    items.set(ids.sheetId, sheet);
    sheet.set('type', 'qa_tc_sheet');
    sheet.set('name', '상한 초과 시트');
    sheet.set('pos', 'zz');
    const column = new Y.Map<string>();
    items.set(ids.columnId, column);
    column.set('type', 'qa_tc_column');
    column.set('sheet', ids.sheetId);
    column.set('label', '열');
    column.set('title', '열');
    column.set('pos', 'a');
    const row = new Y.Map<string>();
    items.set(ids.rowId, row);
    row.set('type', 'qa_tc_row');
    row.set('sheet', ids.sheetId);
    row.set('name', '행');
    row.set('note', '');
    row.set('pos', 'a');
  });
}

async function storedSheetCount(qaCaseId: string): Promise<number> {
  const row = await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  return row?.state
    ? projectQaTc(qaTcDocFromState(new Uint8Array(row.state))).sheets.length
    : 0;
}

describe('거절된 TC 변경의 복구 데이터 작성자', () => {
  it(
    'A와 B의 변경이 저장되기 전에 B가 업로드해도 A의 변경을 B에게 귀속하지 않는다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const author = await connect(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.member.cookie,
      );
      author.doc.transact(() => {
        for (
          let index = projectQaTc(author.doc).sheets.length;
          index < QA_TC_SHEET_LIMIT;
          index += 1
        ) {
          addQaTcSheet(author.doc, {
            sheetId: randomUUID(),
            name: `정상 시트 ${index}`,
            columns: [],
            rows: [],
          });
        }
      });
      await waitFor(async () =>
        (await storedSheetCount(id)) === QA_TC_SHEET_LIMIT ? true : null,
      );
      author.close();

      const ids = {
        sheetId: randomUUID(),
        columnId: randomUUID(),
        rowId: randomUUID(),
      };
      const authorDoc = new Y.Doc();
      Y.applyUpdate(authorDoc, encodeQaTcDoc(author.doc));
      addExcessSheet(authorDoc, ids);

      const otherDoc = new Y.Doc();
      Y.applyUpdate(otherDoc, encodeQaTcDoc(authorDoc), 'remote');
      setQaTcCell(otherDoc, {
        sheetId: ids.sheetId,
        rowId: ids.rowId,
        columnId: ids.columnId,
        value: OTHER_VALUE,
      });

      const before = await c.testDb.db
        .tenant(c.f.workspaceId)
        .qaTcRejectedChangeItem.count({ where: { qaCaseId: id } });
      expect(before).toBe(0);

      const upload = async () => {
        const response = await fetch(
          `${c.auth.baseUrl}${qaTcRejectedUploadPath(id)}`,
          {
            method: 'POST',
            headers: {
              cookie: c.f.teammate.cookie,
              'content-type': 'application/json',
            },
            body: JSON.stringify({
              state: Buffer.from(encodeQaTcDoc(otherDoc)).toString('base64'),
            }),
          },
        );
        expect(response.status).toBe(204);
      };
      await upload();

      const saved = async () => {
        const response = await callQa(
          c.f,
          workbookPath(id, '/rejected-changes'),
          c.f.member.cookie,
        );
        expect(response.status).toBe(200);
        return (await response.json()) as QaTcRejectedChangeList;
      };
      const entries = (list: QaTcRejectedChangeList) =>
        list.items.flatMap((group) =>
          group.items.map((item) => ({
            actor: group.actor?.userId ?? null,
            item,
          })),
        );

      const list = await saved();
      const all = entries(list);
      const cell = all.find(
        ({ item }) =>
          item.target === QaTcHistoryTarget.cell &&
          item.rowId === ids.rowId &&
          item.afterValue === OTHER_VALUE,
      );
      expect(cell).toBeDefined();

      const authoredByA = all.filter(
        ({ item }) =>
          item.target !== QaTcHistoryTarget.cell &&
          (item.sheetId === ids.sheetId ||
            item.rowId === ids.rowId ||
            item.columnId === ids.columnId),
      );
      expect(authoredByA.length).toBeGreaterThan(0);
      for (const entry of authoredByA) {
        expect(entry.actor).not.toBe(c.f.teammate.id);
      }

      const authorsBefore = all
        .map(({ actor, item }) => ({
          actor,
          target: item.target,
          sheetId: item.sheetId,
          rowId: item.rowId,
          columnId: item.columnId,
          afterValue: item.afterValue,
        }))
        .sort((left, right) =>
          JSON.stringify(left).localeCompare(JSON.stringify(right)),
        );
      await upload();
      const authorsAfter = entries(await saved())
        .map(({ actor, item }) => ({
          actor,
          target: item.target,
          sheetId: item.sheetId,
          rowId: item.rowId,
          columnId: item.columnId,
          afterValue: item.afterValue,
        }))
        .sort((left, right) =>
          JSON.stringify(left).localeCompare(JSON.stringify(right)),
        );
      expect(authorsAfter).toEqual(authorsBefore);

      authorDoc.destroy();
      otherDoc.destroy();
    },
    STORE_TIMEOUT_MS,
  );
});
