const HALF = 2;

/** 이 보드에서 시작한 끌기만 싣는 형식. 바깥에서 끌어온 글 · 파일은 받지 않는다 */
export const BOARD_DRAG_TYPE = 'application/x-polaris-issue';

export function isBoardDrag(data: DataTransfer): boolean {
  return data.types.includes(BOARD_DRAG_TYPE);
}

/** 놓을 자리: 끌고 있는 카드를 뺀 열 카드 중 세로 가운데가 포인터보다 위인 개수 */
export function dropIndex(
  list: HTMLElement,
  clientY: number,
  idAttribute: string,
  draggingId: string | null,
): number {
  const cards = Array.from(
    list.querySelectorAll<HTMLElement>(`[${idAttribute}]`),
  ).filter((card) => card.getAttribute(idAttribute) !== draggingId);
  return cards.filter((card) => {
    const rect = card.getBoundingClientRect();
    return rect.top + rect.height / HALF < clientY;
  }).length;
}
