import {
  isQaTcResultColumn,
  projectQaTc,
  qaTcColumnResult,
} from '@polaris/doc-model';
import {
  QaTcColumnKind,
  QaTcOperationType,
  qaTcEnvResultValue,
  type QaTcAgentOperation,
  type QaTcColumn,
} from '@polaris/schema';
import type * as Y from 'yjs';

const INVALID_ENV_RESULT =
  '환경별 결과 열에는 진행 전만 입력하거나 비워 둘 수 있습니다.';
const RESULT_FORBIDDEN =
  '테스트 결과는 사람이 웹에서 정합니다. 결과 열은 비워 두세요.';

/** 결과로 집계되는 값의 거절 문구 */
function resultProblem(column: QaTcColumn, value: string): string | null {
  if (
    column.kind === QaTcColumnKind.envResult &&
    qaTcEnvResultValue(value) === undefined
  ) {
    return INVALID_ENV_RESULT;
  }
  const row = {
    id: '',
    name: '',
    result: null,
    note: '',
    cells: { [column.id]: value },
  };
  return qaTcColumnResult(row, column) === null ? null : RESULT_FORBIDDEN;
}

/** 에이전트가 환경별 결과 열과 Status 열에 쓴 값의 거절 문구 */
export function agentResultProblem(
  doc: Y.Doc,
  operations: readonly QaTcAgentOperation[],
): string | null {
  const columns = new Map(
    projectQaTc(doc)
      .sheets.flatMap((sheet) => sheet.columns)
      .filter(isQaTcResultColumn)
      .map((column) => [column.id, column]),
  );
  for (const operation of operations) {
    if (operation.type !== QaTcOperationType.set_cell) {
      continue;
    }
    const column = columns.get(operation.columnId);
    const problem = column ? resultProblem(column, operation.value) : null;
    if (problem) {
      return problem;
    }
  }
  return null;
}
