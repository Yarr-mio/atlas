import { randomUUID } from 'node:crypto';
import {
  checkQaTcDoc,
  projectQaTc,
  qaTcDocFromState,
  setQaTcCell,
} from '@polaris/doc-model';
import {
  COLLAB_PATH,
  CollabSignalType,
  QA_TC_CELL_MAX,
  qaTcCollabName,
} from '@polaris/schema';
import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { CollabServer } from '@/collab/collab.server.ts';
import {
  connect,
  waitFor,
  type CollabClient,
} from './support/collab-client.ts';
import {
  createWorkbook,
  firstSheet,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const STORE_TIMEOUT_MS = 30_000;
const OTHER_VALUE = '다른 사용자의 정상 변경';
const LATER_VALUE = '거절 뒤 정상 변경';
const c = useQaTcContext();

function rejected(client: CollabClient): boolean {
  return client.stateless.some((payload) =>
    payload.includes(CollabSignalType.enum.store_rejected),
  );
}

function serverDoc(name: string): Y.Doc | undefined {
  return c.auth.app.get(CollabServer).hocuspocus.documents.get(name);
}

async function storedDoc(qaCaseId: string) {
  const row = await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  return row?.state ? qaTcDocFromState(new Uint8Array(row.state)) : null;
}

function addInvalidItem(doc: Y.Doc): string {
  const id = randomUUID();
  doc.transact(() => {
    const item = new Y.Map<string>();
    doc.getMap<Y.Map<string>>('items').set(id, item);
    item.set('type', 'unknown_item');
  });
  return id;
}

function exceedSheets(doc: Y.Doc): void {
  doc.transact(() => {
    for (let index = 0; index < 10; index += 1) {
      const item = new Y.Map<string>();
      doc.getMap<Y.Map<string>>('items').set(randomUUID(), item);
      item.set('type', 'qa_tc_sheet');
      item.set('name', `초과 ${index}`);
      item.set('pos', `z${index}`);
    }
  });
}

function cellValue(doc: Y.Doc, columnId: string): string | undefined {
  return projectQaTc(doc).sheets[0]?.rows[0]?.cells[columnId];
}

describe('TC 저장 거절 뒤 복구', () => {
  it(
    '구조 검증 실패로 저장이 거절되면 서버 Y.Doc이 마지막 정상 상태로 돌아간다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const name = qaTcCollabName(id);
      const client = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      const invalidId = addInvalidItem(client.doc);
      await waitFor(() => rejected(client));
      const live = serverDoc(name);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      expect(live?.getMap('items').has(invalidId)).toBe(false);
      await waitFor(() =>
        client.doc.getMap('items').has(invalidId) ? null : true,
      );
      expect(
        client.stateless.some((payload) =>
          payload.includes(CollabSignalType.enum.content_replaced),
        ),
      ).toBe(true);
      expect((await readWorkbook(c, id)).content.sheets).toHaveLength(1);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '상한 초과로 저장이 거절된 뒤 정상 변경은 다시 저장된다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const name = qaTcCollabName(id);
      const client = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      exceedSheets(client.doc);
      await waitFor(() => rejected(client));
      const live = serverDoc(name);
      expect(live && projectQaTc(live).sheets).toHaveLength(1);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      await waitFor(() =>
        projectQaTc(client.doc).sheets.length === 1 ? true : null,
      );

      setQaTcCell(client.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: column.id,
        value: LATER_VALUE,
      });
      const stored = await waitFor(async () => {
        const doc = await storedDoc(id);
        return doc && cellValue(doc, column.id) === LATER_VALUE ? doc : null;
      });
      expect(projectQaTc(stored).sheets).toHaveLength(1);
      expect(checkQaTcDoc(stored).ok).toBe(true);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '셀 길이 상한을 넘는 변경도 거절하고 서버 상태를 복구한다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const name = qaTcCollabName(id);
      const client = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      setQaTcCell(client.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: column.id,
        value: '가'.repeat(QA_TC_CELL_MAX + 1),
      });
      await waitFor(() => rejected(client));
      const live = serverDoc(name);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      expect(
        (live && cellValue(live, column.id)?.length) ?? 0,
      ).toBeLessThanOrEqual(QA_TC_CELL_MAX);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '복구 과정에서 다른 사용자의 정상 변경은 남는다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const other = sheet.columns[1] ?? column;
      const name = qaTcCollabName(id);
      const writer = await connect(c.auth.baseUrl, name, c.f.teammate.cookie);
      const invalid = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      setQaTcCell(writer.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: other.id,
        value: OTHER_VALUE,
      });
      await waitFor(() =>
        cellValue(invalid.doc, other.id) === OTHER_VALUE ? true : null,
      );
      addInvalidItem(invalid.doc);
      await waitFor(() => rejected(invalid));
      const live = serverDoc(name);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      expect(live && cellValue(live, other.id)).toBe(OTHER_VALUE);
      const stored = await waitFor(async () => {
        const doc = await storedDoc(id);
        return doc && cellValue(doc, other.id) === OTHER_VALUE ? doc : null;
      });
      expect(checkQaTcDoc(stored).ok).toBe(true);
      writer.close();
      invalid.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '거절된 클라이언트가 같은 Y.Doc으로 다시 연결하면 마지막 정상 상태와 동기화된다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const name = qaTcCollabName(id);
      const client = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      const invalidId = addInvalidItem(client.doc);
      await waitFor(() => rejected(client));
      client.close();

      const socket = new HocuspocusProviderWebsocket({
        url: `${c.auth.baseUrl.replace(/^http/, 'ws')}${COLLAB_PATH}`,
        WebSocketPolyfill: class extends WebSocket {
          constructor(url: string | URL, protocols?: string | string[]) {
            super(url, {
              protocols,
              headers: { cookie: c.f.member.cookie },
            });
          }
        },
      });
      const provider = new HocuspocusProvider({
        websocketProvider: socket,
        name,
        document: client.doc,
      });
      provider.attach();
      await waitFor(() => (provider.synced ? true : null));
      expect(client.doc.getMap('items').has(invalidId)).toBe(false);
      expect(checkQaTcDoc(client.doc).ok).toBe(true);

      const fresh = await connect(c.auth.baseUrl, name, c.f.teammate.cookie);
      expect(fresh.doc.getMap('items').has(invalidId)).toBe(false);
      expect(checkQaTcDoc(fresh.doc).ok).toBe(true);
      const live = serverDoc(name);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      fresh.close();
      provider.destroy();
      socket.destroy();
    },
    STORE_TIMEOUT_MS,
  );
});
