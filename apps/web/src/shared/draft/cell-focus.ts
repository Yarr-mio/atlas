/** 문서 항목의 칸 하나에서 고를 글 */
export interface CellSelection {
  readonly itemId: string;
  readonly key: string;
  readonly from: number;
  readonly to: number;
}

/** 칸을 찾는 이름(DraftInput.cell) */
export const cellName = (itemId: string, key: string): string =>
  `${itemId}:${key}`;

/** 화면에 있는 그 칸으로 가서 글을 고른다. 없으면 아무 일도 하지 않는다 */
export function focusCell({ itemId, key, from, to }: CellSelection): void {
  const name = CSS.escape(cellName(itemId, key));
  const cell = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[data-cell="${name}"]`,
  );
  if (cell) {
    cell.scrollIntoView({ block: 'center' });
    cell.focus();
    cell.setSelectionRange(from, to);
  }
}
