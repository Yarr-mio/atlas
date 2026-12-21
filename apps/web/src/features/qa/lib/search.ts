export interface QaListSearch {
  new?: '1';
}

export const QA_LIST_NEW = '1';
const NEW_FLAG = QA_LIST_NEW;
const NEW_TRUE = 'true';
const NEW_NUMBER = 1;

function isNewFlag(value: unknown): boolean {
  return (
    value === true ||
    value === NEW_NUMBER ||
    value === NEW_FLAG ||
    value === NEW_TRUE
  );
}

/** `/qa?new=1`이면 새 QA 건 모달을 연다 */
export function parseQaListSearch(
  search: Record<string, unknown>,
): QaListSearch {
  return isNewFlag(search['new']) ? { new: NEW_FLAG } : {};
}
