import { randomUUID } from 'node:crypto';
import { qaTcRowOutcome } from '@polaris/doc-model';
import {
  ErrorCode,
  QA_TC_STATUS_TODO,
  QaTcColumnKind,
  QaTcColumnType,
  QaTcResult,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  agentInput,
  agentParams,
  agentService,
  draftSheet,
  failure,
  savedSheet,
} from './support/qa-tc-agent-fixture.ts';
import {
  createWorkbook,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const BAD_REQUEST = 400;
const ENV_COLUMN = { title: 'STG', kind: QaTcColumnKind.envResult };
const STATUS_COLUMN = { title: '1차 결과', type: QaTcColumnType.status };
const c = useQaTcContext();

/** 첫 행의 결과 열에 값을 넣은 새 시트 초안 */
function resultDraft(column: object, value: string) {
  const draft = draftSheet();
  const resultId = randomUUID();
  const [sheet, ...cells] = draft.operations;
  return {
    sheetId: draft.sheetId,
    operations: [
      {
        ...sheet,
        columns: [
          { id: draft.columnId, label: '', title: '테스트 항목' },
          { id: resultId, label: '', ...column },
        ],
      },
      ...cells,
      {
        type: 'set_cell',
        sheetId: draft.sheetId,
        rowId: draft.rows[0]?.id,
        columnId: resultId,
        value,
      },
    ],
  };
}

async function save(operations: unknown[]) {
  const id = await newCase(c);
  await createWorkbook(c, id);
  const saving = agentService(c).saveAgentDraft(
    c.f.member.id,
    agentParams(c, id),
    agentInput(operations),
  );
  return { id, saving };
}

describe('에이전트의 TC 결과 입력', () => {
  it.each([
    ['환경별 결과', ENV_COLUMN, '성공'],
    ['환경별 결과', ENV_COLUMN, '실패'],
    ['환경별 결과', ENV_COLUMN, '진행 중'],
    ['환경별 결과', ENV_COLUMN, '완료'],
    ['환경별 결과', ENV_COLUMN, ' PASS '],
    ['Status', STATUS_COLUMN, QaTcResult.enum.pass],
    ['Status', STATUS_COLUMN, QaTcResult.enum.fail],
    ['Status', STATUS_COLUMN, QaTcResult.enum.in_progress],
    ['Status', STATUS_COLUMN, '성공'],
  ])('%s 열의 결과 값을 거절한다 %#', async (_name, column, value) => {
    const { id, saving } = await save(resultDraft(column, value).operations);
    expect(await failure(saving)).toEqual({
      status: BAD_REQUEST,
      code: ErrorCode.RequestInvalid,
    });
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(loaded.content.sheets).toHaveLength(1);
  });

  it('거절할 때 결과는 사람이 정한다고 안내한다', async () => {
    const { saving } = await save(resultDraft(ENV_COLUMN, '성공').operations);
    await expect(saving).rejects.toThrow('사람이 웹에서');
  });

  it.each([
    ['환경별 결과', ENV_COLUMN, ''],
    ['환경별 결과', ENV_COLUMN, '진행 전'],
    ['Status', STATUS_COLUMN, ''],
    ['Status', STATUS_COLUMN, QA_TC_STATUS_TODO],
  ])('%s 열의 미실행 값은 저장한다 %#', async (_name, column, value) => {
    const draft = resultDraft(column, value);
    const { id, saving } = await save(draft.operations);
    await saving;
    const sheet = savedSheet(await readWorkbook(c, id), draft.sheetId);
    expect(sheet?.rows).toHaveLength(2);
    for (const row of sheet?.rows ?? []) {
      expect(qaTcRowOutcome(row, sheet?.columns ?? [])).toBeNull();
    }
  });

  it('텍스트 열에는 결과와 같은 글도 저장한다', async () => {
    const draft = resultDraft({ title: '기대 결과' }, '성공');
    const { id, saving } = await save(draft.operations);
    await saving;
    const sheet = savedSheet(await readWorkbook(c, id), draft.sheetId);
    expect(Object.values(sheet?.rows[0]?.cells ?? {})).toContain('성공');
  });
});
