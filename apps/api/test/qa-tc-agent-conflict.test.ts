import { randomUUID } from 'node:crypto';
import { setQaTcCell } from '@polaris/doc-model';
import { qaTcCollabName, QaTcOperationType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { connect, waitFor } from './support/collab-client.ts';
import {
  agentInput,
  agentParams,
  agentService,
  draftSheet,
  failure,
} from './support/qa-tc-agent-fixture.ts';
import {
  CONFLICT,
  createWorkbook,
  firstSheet,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const BAD_REQUEST = 400;
const HUMAN_VALUE = '사람 저장';
const c = useQaTcContext();

describe('에이전트 TC 초안 저장의 제한과 충돌', () => {
  it('새 시트의 결과와 비고 입력, 시트 이름 변경을 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, row } = firstSheet(workbook);
    const draft = draftSheet();
    const rejected = [
      [
        ...draft.operations,
        {
          type: 'set_result',
          sheetId: draft.sheetId,
          rowId: draft.rows[0]?.id,
          result: 'pass',
        },
      ],
      [{ type: 'set_note', sheetId: sheet.id, rowId: row.id, note: '비고' }],
      [{ type: 'rename_sheet', sheetId: sheet.id, name: '변경' }],
    ];
    for (const operations of rejected) {
      const error = await failure(
        agentService(c).saveAgentDraft(
          c.f.member.id,
          agentParams(c, id),
          agentInput(operations),
        ),
      );
      expect(error.status).toBe(BAD_REQUEST);
    }
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(loaded.content).toEqual(workbook.content);
  });

  it('add_sheet보다 앞에 있는 그 시트의 셀 입력을 거절한다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const draft = draftSheet();
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput([draft.operations[1], draft.operations[0]]),
      ),
    );
    expect(error.status).toBe(BAD_REQUEST);
    expect((await readWorkbook(c, id)).content.sheets).toHaveLength(1);
  });

  it('같은 requestId 재전송은 두 번 반영하지 않는다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const input = agentInput();
    const save = () =>
      agentService(c).saveAgentDraft(c.f.member.id, agentParams(c, id), input);
    expect(await save()).toEqual({ version: 2 });
    expect(await save()).toEqual({ version: 2 });
    expect((await readWorkbook(c, id)).content.sheets).toHaveLength(2);
  });

  it('같은 requestId를 다른 사용자나 사람이 다시 쓰면 409다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const requestId = randomUUID();
    const input = agentInput(draftSheet().operations, 1, requestId);
    await agentService(c).saveAgentDraft(
      c.f.member.id,
      agentParams(c, id),
      input,
    );

    const otherAgent = await failure(
      agentService(c).saveAgentDraft(
        c.f.teammate.id,
        agentParams(c, id),
        input,
      ),
    );
    expect(otherAgent).toEqual({
      status: CONFLICT,
      code: 'qa.tc_request_conflict',
    });

    void workbook;
  });

  it('같은 requestId를 다른 viaGrantId의 에이전트가 다시 쓰면 409다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const input = agentInput();
    await agentService(c).saveAgentDraft(
      c.f.member.id,
      agentParams(c, id),
      input,
      randomUUID(),
    );
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        input,
        randomUUID(),
      ),
    );
    expect(error).toEqual({
      status: CONFLICT,
      code: 'qa.tc_request_conflict',
    });
  });

  it('에이전트 둘이 서로 다른 시트를 동시에 추가하면 둘 다 반영된다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const results = await Promise.all([
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput(),
      ),
      agentService(c).saveAgentDraft(
        c.f.teammate.id,
        agentParams(c, id),
        agentInput(),
      ),
    ]);
    expect(results).toHaveLength(2);
    const loaded = await readWorkbook(c, id);
    expect(loaded.content.sheets).toHaveLength(3);
  });

  it('사람이 수정한 셀과 다른 시트를 추가하는 에이전트 변경은 모두 남는다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, row, column } = firstSheet(workbook);
    const client = await connect(
      c.auth.baseUrl,
      qaTcCollabName(id),
      c.f.member.cookie,
    );
    setQaTcCell(client.doc, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: HUMAN_VALUE,
    });
    await agentService(c).saveAgentDraft(
      c.f.teammate.id,
      agentParams(c, id),
      agentInput(),
    );
    client.close();
    const loaded = await waitFor(async () => {
      const current = await readWorkbook(c, id);
      return current.content.sheets[0]?.rows[0]?.cells[column.id] ===
        HUMAN_VALUE && current.content.sheets.length === 2
        ? current
        : null;
    });
    expect(loaded.content.sheets).toHaveLength(2);
  });

  it('에이전트가 읽은 값과 현재 셀 값이 다르면 거절하고 사람의 값을 보존한다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const draft = draftSheet();
    const operations = draft.operations.map((operation) =>
      operation.type === QaTcOperationType.set_cell
        ? { ...operation, expectedValue: '이전 값' }
        : operation,
    );
    const error = await failure(
      agentService(c).saveAgentDraft(
        c.f.member.id,
        agentParams(c, id),
        agentInput(operations),
      ),
    );
    expect(error.status).toBe(CONFLICT);
    expect((await readWorkbook(c, id)).content.sheets).toHaveLength(1);
  });
});
