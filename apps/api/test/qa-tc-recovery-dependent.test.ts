import { randomUUID } from 'node:crypto';
import {
  addQaTcSheet,
  checkQaTcDoc,
  encodeQaTcDoc,
  projectQaTc,
  qaTcDocFromState,
  QaTcHistoryTarget,
  setQaTcCell,
  preserveQaTcRejectedSnapshot,
} from '@polaris/doc-model';
import { qaTcRejectedUploadPath } from '@polaris/schema';
import {
  COLLAB_PATH,
  CollabSignalType,
  QA_TC_SHEET_LIMIT,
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
  newCase,
  readWorkbook,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';
import { callQa } from './support/qa-case-fixture.ts';
import type { QaTcRejectedChangeList } from '@polaris/schema';

const STORE_TIMEOUT_MS = 30_000;
const OTHER_VALUE = '다른 사용자의 정상 변경';
const c = useQaTcContext();

function rejected(client: CollabClient): boolean {
  return client.stateless.some((payload) =>
    payload.includes(CollabSignalType.enum.store_rejected),
  );
}

async function storedSheetCount(qaCaseId: string): Promise<number> {
  const row = await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  return row?.state
    ? projectQaTc(qaTcDocFromState(new Uint8Array(row.state))).sheets.length
    : 0;
}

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

describe('TC 복구와 거절된 새 항목의 수정', () => {
  it(
    '상한 초과 시트의 다른 사용자 수정은 정상 문서에서 빠지고 별도 복구 데이터에 남는다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const name = qaTcCollabName(id);
      const author = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      const other = await connect(c.auth.baseUrl, name, c.f.teammate.cookie);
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

      const ids = {
        sheetId: randomUUID(),
        columnId: randomUUID(),
        rowId: randomUUID(),
      };
      const replica = new Y.Doc();
      Y.applyUpdate(replica, encodeQaTcDoc(author.doc));
      addExcessSheet(replica, ids);
      const creation = Y.encodeStateAsUpdate(
        replica,
        Y.encodeStateVector(author.doc),
      );
      setQaTcCell(replica, {
        sheetId: ids.sheetId,
        rowId: ids.rowId,
        columnId: ids.columnId,
        value: OTHER_VALUE,
      });

      Y.applyUpdate(author.doc, creation);
      await waitFor(() => rejected(author));
      other.close();
      const offline = new Y.Doc();
      Y.applyUpdate(offline, encodeQaTcDoc(replica));
      const uploads: number[] = [];
      const uploadState = async (state: Uint8Array) => {
        const response = await fetch(
          `${c.auth.baseUrl}${qaTcRejectedUploadPath(id)}`,
          {
            method: 'POST',
            headers: {
              cookie: c.f.teammate.cookie,
              'content-type': 'application/json',
            },
            body: JSON.stringify({
              state: Buffer.from(state).toString('base64'),
            }),
          },
        );
        uploads.push(response.status);
        if (!response.ok) {
          throw new Error('업로드 실패');
        }
      };
      const _stopPreserving = preserveQaTcRejectedSnapshot(offline, {
        isRemote: (origin) => origin === offlineProviderRef.current,
        upload: uploadState,
      });
      const offlineProviderRef: { current: HocuspocusProvider | null } = {
        current: null,
      };
      const socket = new HocuspocusProviderWebsocket({
        url: `${c.auth.baseUrl.replace(/^http/, 'ws')}${COLLAB_PATH}`,
        WebSocketPolyfill: class extends WebSocket {
          constructor(url: string | URL, protocols?: string | string[]) {
            super(url, {
              protocols,
              headers: { cookie: c.f.teammate.cookie },
            });
          }
        },
      });
      const offlineSignals: string[] = [];
      const offlineProvider = new HocuspocusProvider({
        websocketProvider: socket,
        name,
        document: offline,
        onStateless: ({ payload }) => offlineSignals.push(payload),
      });
      offlineProviderRef.current = offlineProvider;
      offlineProvider.attach();
      await waitFor(() => (offlineProvider.synced ? true : null));
      await new Promise((resolve) => setTimeout(resolve, 500));

      const live = c.auth.app.get(CollabServer).hocuspocus.documents.get(name);
      expect(live && checkQaTcDoc(live).ok).toBe(true);
      expect(live && projectQaTc(live).sheets).toHaveLength(QA_TC_SHEET_LIMIT);
      expect(live?.getMap('items').has(ids.sheetId)).toBe(false);
      expect(live?.getMap('items').has(ids.rowId)).toBe(false);
      expect(
        live
          ?.getMap<Y.Map<string>>('items')
          .get(ids.rowId)
          ?.get(`cell:${ids.columnId}`),
      ).toBeUndefined();
      expect(
        projectQaTc(offline).sheets.some((sheet) => sheet.id === ids.sheetId),
      ).toBe(false);

      const saved = async () => {
        const response = await callQa(
          c.f,
          workbookPath(id, '/rejected-changes'),
          c.f.member.cookie,
        );
        expect(response.status).toBe(200);
        return (await response.json()) as QaTcRejectedChangeList;
      };
      const preserved = await waitFor(async () => {
        const list = await saved();
        const cell = list.items
          .flatMap((group) => group.items.map((item) => ({ group, item })))
          .find(
            ({ item }) =>
              item.target === QaTcHistoryTarget.cell &&
              item.rowId === ids.rowId &&
              item.afterValue === OTHER_VALUE,
          );
        return cell ?? null;
      });
      expect(preserved.item.sheetId).toBe(ids.sheetId);
      expect(preserved.item.columnId).toBe(ids.columnId);
      expect(preserved.group.qaCaseId).toBe(id);
      expect(preserved.group.actor).toBeNull();
      expect(preserved.group.rejectedAt).toBeTruthy();
      const rejectedState = qaTcDocFromState(
        new Uint8Array(Buffer.from(preserved.group.state, 'base64')),
      );
      expect(
        projectQaTc(rejectedState).sheets.some(
          (sheet) => sheet.id === ids.sheetId,
        ),
      ).toBe(true);

      const beforeDuplicate = (await saved()).items.flatMap(
        (group) => group.items,
      ).length;
      await uploadState(encodeQaTcDoc(replica));
      await uploadState(encodeQaTcDoc(replica));
      Y.applyUpdate(offline, encodeQaTcDoc(replica));
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const afterDuplicate = (await saved()).items.flatMap(
        (group) => group.items,
      ).length;
      expect(afterDuplicate).toBe(beforeDuplicate);
      const retried = (await saved()).items
        .flatMap((group) => group.items.map((item) => ({ group, item })))
        .find(
          ({ item }) =>
            item.target === QaTcHistoryTarget.cell &&
            item.rowId === ids.rowId &&
            item.afterValue === OTHER_VALUE,
        );
      expect(retried?.item.afterValue).toBe(OTHER_VALUE);
      expect(retried?.group.actor).toBeNull();

      const workbook = await readWorkbook(c, id);
      expect(workbook.content.sheets).toHaveLength(QA_TC_SHEET_LIMIT);
      expect(
        workbook.content.sheets.some((sheet) => sheet.id === ids.sheetId),
      ).toBe(false);
      const rows = await c.testDb.db
        .tenant(c.f.workspaceId)
        .qaTcRejectedChange.count({ where: { qaCaseId: id } });
      expect(rows).toBeGreaterThan(0);
      author.close();
      offlineProvider.destroy();
      socket.destroy();
      offline.destroy();
      replica.destroy();
      rejectedState.destroy();
    },
    STORE_TIMEOUT_MS,
  );
});
