import { randomUUID } from 'node:crypto';
import {
  addQaTcRow,
  projectQaTc,
  qaTcDocFromState,
  setQaTcCell,
} from '@polaris/doc-model';
import {
  CollabSignal,
  CollabSignalType,
  qaTcCollabName,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
const FIRST_VALUE = '첫 사용자';
const SECOND_VALUE = '둘째 사용자';
import * as Y from 'yjs';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';
import { connect, denialOf, waitFor } from './support/collab-client.ts';
import {
  createWorkbook,
  firstSheet,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const STORE_TIMEOUT_MS = 30_000;
const c = useQaTcContext();

async function storedDoc(qaCaseId: string) {
  const row = await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  return row?.state ? qaTcDocFromState(new Uint8Array(row.state)) : null;
}

describe('TC 협업 연결', () => {
  it(
    '두 사용자가 서로 다른 셀을 동시에 수정하면 두 변경이 저장된다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const other = sheet.columns[1]!;
      const name = qaTcCollabName(id);
      const left = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      const right = await connect(c.auth.baseUrl, name, c.f.teammate.cookie);
      setQaTcCell(left.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: column.id,
        value: FIRST_VALUE,
      });
      setQaTcCell(right.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: other.id,
        value: SECOND_VALUE,
      });
      await waitFor(
        () =>
          projectQaTc(right.doc).sheets[0]?.rows[0]?.cells[column.id] ===
          FIRST_VALUE,
      );
      left.close();
      right.close();
      const stored = await waitFor(async () => {
        const doc = await storedDoc(id);
        const cells = doc && projectQaTc(doc).sheets[0]?.rows[0]?.cells;
        return cells?.[column.id] === FIRST_VALUE &&
          cells[other.id] === SECOND_VALUE
          ? doc
          : null;
      });
      expect(projectQaTc(stored).sheets[0]?.rows[0]?.cells[other.id]).toBe(
        SECOND_VALUE,
      );
      const loaded = await readWorkbook(c, id);
      expect(loaded.content.sheets[0]?.rows[0]?.cells[column.id]).toBe(
        FIRST_VALUE,
      );
      expect(loaded.collabName).toBe(name);
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '재연결하면 저장된 변경을 받고 접속자 정보를 받는다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet } = firstSheet(workbook);
      const name = qaTcCollabName(id);
      const writer = await connect(c.auth.baseUrl, name, c.f.member.cookie);
      const rowId = randomUUID();
      addQaTcRow(writer.doc, { sheetId: sheet.id, id: rowId });
      const presence = writer.stateless
        .map((payload) => CollabSignal.parse(JSON.parse(payload)))
        .find((signal) => signal.type === CollabSignalType.enum.presence_self);
      expect(presence).toMatchObject({
        user: { id: c.f.member.id },
      });
      writer.close();
      await waitFor(async () => {
        const doc = await storedDoc(id);
        return doc
          ? projectQaTc(doc).sheets[0]?.rows.some((row) => row.id === rowId)
          : false;
      });
      const reopened = await connect(c.auth.baseUrl, name, c.f.teammate.cookie);
      expect(
        projectQaTc(reopened.doc).sheets[0]?.rows.some(
          (row) => row.id === rowId,
        ),
      ).toBe(true);
      reopened.close();
    },
    STORE_TIMEOUT_MS,
  );

  it('다른 팀 사용자와 없는 TC 문서의 연결은 거절한다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    expect(
      await denialOf(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.otherTeamMember.cookie,
      ),
    ).toBe('not_found');
    const missing = await newCase(c);
    expect(
      await denialOf(
        c.auth.baseUrl,
        qaTcCollabName(missing),
        c.f.member.cookie,
      ),
    ).toBe('not_found');
  });

  it(
    '권한이 해제되면 열린 연결을 닫는다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const client = await connect(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.teammate.cookie,
      );
      c.auth.app.get(RevocationBus).revoke({
        kind: RevocationKind.Membership,
        workspaceId: c.f.workspaceId,
        userId: c.f.teammate.id,
      });
      await waitFor(() => client.closes.length > 0);
      expect(client.closes).toContain('Forbidden');
      client.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '상한을 넘는 변경은 저장을 거절하고 저장된 내용을 유지한다',
    async () => {
      const id = await newCase(c);
      await createWorkbook(c, id);
      const client = await connect(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.member.cookie,
      );
      client.doc.transact(() => {
        for (let index = 0; index < 10; index += 1) {
          const item = new Y.Map<string>();
          client.doc.getMap<Y.Map<string>>('items').set(randomUUID(), item);
          item.set('type', 'qa_tc_sheet');
          item.set('name', `초과 ${index}`);
          item.set('pos', `z${index}`);
        }
      });
      await waitFor(() =>
        client.stateless.some((payload) =>
          payload.includes(CollabSignalType.enum.store_rejected),
        ),
      );
      expect((await readWorkbook(c, id)).content.sheets).toHaveLength(1);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );
});
