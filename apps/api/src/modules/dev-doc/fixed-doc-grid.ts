export interface GridSize {
  readonly width: number;
  readonly height: number;
}
export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

/** 캔버스 카드 사이 간격. 웹 편집기와 같다 */
const CARD_GAP = 120;

/** AI가 만든 카드를 이미 있는 카드들 아래에 바둑판으로 놓는다. 자리는 사람이 화면에서 옮긴다 */
export function gridSpots(
  sizes: readonly GridSize[],
  occupied: readonly (GridPoint & GridSize)[],
): GridPoint[] {
  const left = occupied.length ? Math.min(...occupied.map(({ x }) => x)) : 0;
  const top = occupied.length
    ? Math.max(...occupied.map(({ y, height }) => y + height)) + CARD_GAP
    : 0;
  const perRow = Math.ceil(Math.sqrt(sizes.length));
  const spots: GridPoint[] = [];
  let y = top;
  for (let start = 0; start < sizes.length; start += perRow) {
    const row = sizes.slice(start, start + perRow);
    let x = left;
    for (const { width } of row) {
      spots.push({ x, y });
      x += width + CARD_GAP;
    }
    y += Math.max(...row.map(({ height }) => height)) + CARD_GAP;
  }
  return spots;
}
