import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  QaTcOperationType,
  SaveQaTcAgentDraftInput,
  type QaTcOperation,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';

/** 에이전트 저장 입력 검사 */
export function parseQaTcAgentDraftInput(
  input: unknown,
): SaveQaTcAgentDraftInput {
  const checked = SaveQaTcAgentDraftInput.safeParse(input);
  if (!checked.success) {
    throw new AppError(
      ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      '에이전트 저장 입력이 올바르지 않습니다.',
    );
  }
  return checked.data;
}

/** 같은 요청에서 추가한 시트의 셀 입력만 허용 */
export function assertQaTcAgentOperations(
  operations: readonly QaTcOperation[],
): void {
  const added = new Set<string>();
  for (const operation of operations) {
    if (operation.type === QaTcOperationType.add_sheet) {
      added.add(operation.sheetId);
      continue;
    }
    if (
      operation.type !== QaTcOperationType.set_cell ||
      !added.has(operation.sheetId)
    ) {
      throw new AppError(
        ErrorCode.RequestInvalid,
        HttpStatus.BAD_REQUEST,
        '에이전트는 새 시트 추가와 그 시트의 셀 입력만 할 수 있습니다.',
      );
    }
  }
}
