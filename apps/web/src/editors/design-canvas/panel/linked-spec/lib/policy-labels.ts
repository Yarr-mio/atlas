import type { PolicyRowState } from '@polaris/doc-model';

const NAME_SEPARATOR = ' · ';
export const UNNAMED_POLICY = '이름 없는 정책';
export const EMPTY_CELL = '(빈 칸)';
export const REMOVED_COLUMN = '지운 열';

/** "코드 · 정책명". 둘 다 비면 "이름 없는 정책" */
export function policyName({ code, name }: PolicyRowState): string {
  const parts = [code, name].filter((part) => part !== '');
  return parts.length === 0 ? UNNAMED_POLICY : parts.join(NAME_SEPARATOR);
}

/** 검색어가 코드 · 정책명 · 표 이름에 들어 있는지 */
export function matchesPolicy(row: PolicyRowState, query: string): boolean {
  const q = query.trim().toLowerCase();
  return (
    q === '' ||
    [row.code, row.name, row.tableTitle].some((text) =>
      text.toLowerCase().includes(q),
    )
  );
}
