import { randomUUID } from 'node:crypto';
import { setQaTcCell } from '@polaris/doc-model';
import {
  qaTcCollabName,
  QaTcActorKind,
  type QaTcHistoryPage,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
const USER_VALUE = '사용자 값';
import {
  callQa,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import {
  agentInput,
  agentParams,
  agentService,
  draftSheet,
} from './support/qa-tc-agent-fixture.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  createWorkbook,
  firstSheet,
  newCase,
  readWorkbook,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';

const STORE_TIMEOUT_MS = 30_000;
const c = useQaTcContext();

async function history(
  qaCaseId: string,
  query = '',
  projectKey?: string,
): Promise<Response> {
  return callQa(
    c.f,
    `${workbookPath(qaCaseId, '/history')}${query}`,
    c.f.member.cookie,
    {
      projectKey,
    },
  );
}

describe('TC 메타데이터와 수정 이력', () => {
  it('최초 등록자와 등록일시를 보존한다', async () => {
    const id = await newCase(c);
    const created = await createWorkbook(c, id);
    expect(created.createdBy?.userId).toBe(c.f.member.id);
    const again = await createWorkbook(c, id);
    expect(again.createdAt).toBe(created.createdAt);
    expect(again.createdBy).toEqual(created.createdBy);
  });

  it(
    '사용자 변경의 전후 값과 에이전트 변경 묶음을 이력에 기록한다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const client = await connect(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.teammate.cookie,
      );
      setQaTcCell(client.doc, {
        sheetId: sheet.id,
        rowId: row.id,
        columnId: column.id,
        value: USER_VALUE,
      });
      client.close();
      await waitFor(async () => {
        const loaded = await readWorkbook(c, id);
        return projectQaTcCells(loaded.content, column.id) === USER_VALUE;
      });
      const draft = draftSheet();
      const requestId = randomUUID();
      const grantId = randomUUID();
      await agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput(draft.operations, 1, requestId),
        grantId,
      );

      const response = await history(id);
      expect(response.status).toBe(OK);
      const page = (await response.json()) as QaTcHistoryPage;
      const agent = page.items.find((item) => item.requestId === requestId);
      expect(agent).toMatchObject({
        actorKind: 'agent',
        viaGrantId: grantId,
        actor: { userId: c.f.member.id },
      });
      expect(agent?.items.length).toBeGreaterThan(1);
      const user = page.items.find(
        (item) => item.actorKind === QaTcActorKind.user,
      );
      expect(user?.items).toContainEqual(
        expect.objectContaining({
          target: 'cell',
          sheetId: sheet.id,
          rowId: row.id,
          columnId: column.id,
          changeType: 'edit',
          afterValue: USER_VALUE,
        }),
      );

      const filtered = await history(id, '?actorKind=agent');
      const agentPage = (await filtered.json()) as QaTcHistoryPage;
      expect(
        agentPage.items.every((item) => item.actorKind === QaTcActorKind.agent),
      ).toBe(true);
      const loaded = await readWorkbook(c, id);
      expect(loaded.createdBy?.userId).toBe(c.f.member.id);
      expect(loaded.updatedActorKind).toBe('agent');
    },
    STORE_TIMEOUT_MS,
  );

  it('다른 프로젝트와 없는 문서의 이력은 404다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    expect((await history(id, '', OTHER_PROJECT_KEY)).status).toBe(NOT_FOUND);
    const missing = await newCase(c);
    expect((await history(missing)).status).toBe(NOT_FOUND);
  });
});

function projectQaTcCells(
  content: { sheets: { rows: { cells: Record<string, string> }[] }[] },
  columnId: string,
) {
  return content.sheets[0]?.rows[0]?.cells[columnId];
}
