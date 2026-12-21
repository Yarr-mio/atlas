import { randomUUID } from 'node:crypto';
import { QA_TC_SHEET_LIMIT } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  NOT_FOUND,
  OTHER_PROJECT_KEY,
  PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import {
  agentInput,
  agentParams,
  agentService,
  draftSheet,
  failure,
  savedSheet,
  storedActor,
} from './support/qa-tc-agent-fixture.ts';
import {
  cellOp,
  createWorkbook,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const BAD_REQUEST = 400;
const c = useQaTcContext();

describe('에이전트 TC 초안 저장', () => {
  it('새 시트와 그 시트의 셀을 저장하고 다시 읽으면 복원된다', async () => {
    const id = await newCase(c);
    const before = await createWorkbook(c, id);
    const draft = draftSheet();
    const grantId = randomUUID();
    const result = await agentService(c).saveAgentDraft(
      c.f.member.id,
      agentParams(c, id),
      agentInput(draft.operations),
      grantId,
    );
    expect(result).toEqual({ version: 2 });

    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(2);
    expect(loaded.content.sheets[0]).toEqual(before.content.sheets[0]);
    const sheet = savedSheet(loaded, draft.sheetId);
    expect(sheet).toMatchObject({
      name: '에이전트 초안',
      rows: [
        { cells: { [draft.columnId]: '초안 셀 1' }, result: null },
        { cells: { [draft.columnId]: '초안 셀 2' }, result: null },
      ],
    });
    expect(sheet?.rows).toHaveLength(2);
    expect(loaded.updatedActorKind).toBe('agent');

    const stored = await storedActor(c, id);
    expect(stored.workbook?.updatedActorKind).toBe('agent');
    expect(stored.workbook?.updatedViaGrantId).toBe(grantId);
    expect(stored.requests[0]?.actorKind).toBe('agent');
    expect(stored.requests[0]?.userId).toBe(c.f.member.id);
    expect(stored.requests[0]?.viaGrantId).toBe(grantId);
  });

  it('변경 하나가 실패하면 새 시트를 포함해 전체가 저장되지 않는다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const draft = draftSheet();
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput([
          ...draft.operations,
          {
            type: 'set_cell',
            sheetId: draft.sheetId,
            rowId: randomUUID(),
            columnId: draft.columnId,
            value: '없는 행',
          },
        ]),
      ),
    );
    expect(error.status).toBe(BAD_REQUEST);
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(loaded.content.sheets).toHaveLength(1);
  });

  it('남아 있는 편집 잠금은 에이전트 저장을 막지 않는다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    await c.testDb.db.tenant(c.f.workspaceId).qaTcLock.create({
      data: {
        workspaceId: c.f.workspaceId,
        qaCaseId: id,
        holderId: c.f.member.id,
        tokenHash: 'legacy',
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const result = await agentService(c).saveAgentDraft(
      c.f.teammate.id,
      agentParams(c, id),
      agentInput(),
    );
    expect(result).toEqual({ version: 2 });
  });

  it('baseVersion이 현재 version과 달라도 새 시트 추가는 반영한다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    await agentService(c).saveAgentDraft(
      c.f.member.id,
      agentParams(c, id),
      agentInput(draftSheet().operations, 2),
    );
    expect((await readWorkbook(c, id)).content.sheets).toHaveLength(2);
  });

  it('통합 문서가 없으면 404이고 자동으로 만들지 않는다', async () => {
    const id = await newCase(c);
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput(),
      ),
    );
    expect(error.status).toBe(NOT_FOUND);
    const count = await c.testDb.db
      .tenant(c.f.workspaceId)
      .qaTcWorkbook.count({ where: { qaCaseId: id } });
    expect(count).toBe(0);
  });

  it('시트가 10장이면 에이전트의 시트 추가를 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const content = structuredClone(workbook.content);
    while (content.sheets.length < QA_TC_SHEET_LIMIT) {
      content.sheets.push({
        id: randomUUID(),
        name: '시트',
        columns: [],
        rows: [],
      });
    }
    await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.updateMany({
      where: { qaCaseId: id },
      data: { content, state: null },
    });
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput(),
      ),
    );
    expect(error).toEqual({
      status: BAD_REQUEST,
      code: 'qa.tc_limit_exceeded',
    });
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(loaded.content.sheets).toHaveLength(QA_TC_SHEET_LIMIT);
  });

  it('다른 workspace, 다른 프로젝트, 비멤버는 404다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const attempts = [
      () =>
        agentService(c).saveAgentDraft(
          c.f.member.id,
          agentParams(c, id, OTHER_PROJECT_KEY),
          agentInput(),
        ),
      () =>
        agentService(c).saveAgentDraft(
          c.f.otherTeamMember.id,
          agentParams(c, id, PROJECT_KEY, c.f.otherWs),
          agentInput(),
        ),
      () =>
        agentService(c).saveAgentDraft(
          c.f.outsider.id,
          agentParams(c, id),
          agentInput(),
        ),
    ];
    for (const attempt of attempts) {
      expect((await failure(attempt())).status).toBe(NOT_FOUND);
    }
    expect((await readWorkbook(c, id)).version).toBe(1);
  });

  it('기존 시트 셀 변경을 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput([cellOp(workbook, '기존 시트')]),
      ),
    );
    expect(error.status).toBe(BAD_REQUEST);
    expect((await readWorkbook(c, id)).content).toEqual(workbook.content);
  });
});
