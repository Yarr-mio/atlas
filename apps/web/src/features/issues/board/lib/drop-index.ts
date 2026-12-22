const HALF = 2;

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
