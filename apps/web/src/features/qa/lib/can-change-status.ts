import type { QaCase } from '@polaris/schema';

/** 담당자와 지정자만 QA 건 진행 상태를 바꿈 */
export function canChangeQaStatus(
  meId: string | undefined,
  item: QaCase,
): boolean {
  if (meId === undefined) {
    return false;
  }
  if (item.createdBy.userId === meId) {
    return true;
  }
  return item.assignees.some((person) => person.userId === meId);
}
