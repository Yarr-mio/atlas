import {
  findQaTcItem,
  isQaTcEnvColumn,
  QaTcItemType,
} from '@polaris/doc-model';
import {
  QaTcOperationType,
  qaTcEnvResultValue,
  type QaTcAgentOperation,
} from '@polaris/schema';
import type * as Y from 'yjs';

const INVALID_ENV_RESULT =
  '환경별 결과 열에는 진행 전, 진행 중, 성공, 실패만 입력할 수 있습니다.';

/** 에이전트가 환경별 결과 열에 쓴 알 수 없는 값의 거절 문구 */
export function agentEnvResultProblem(
  doc: Y.Doc,
  operations: readonly QaTcAgentOperation[],
): string | null {
  for (const operation of operations) {
    if (operation.type !== QaTcOperationType.set_cell) {
      continue;
    }
    const column = findQaTcItem(doc, operation.columnId, QaTcItemType.column);
    if (
      column &&
      isQaTcEnvColumn(column) &&
      qaTcEnvResultValue(operation.value) === undefined
    ) {
      return INVALID_ENV_RESULT;
    }
  }
  return null;
}
