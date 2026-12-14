/** 표 카드 크기(px, 캔버스 좌표). 저장된 너비 · 높이가 없을 때 쓴다 */
export const DEFAULT_COLUMN_WIDTH = 160;
export const MIN_COLUMN_WIDTH = 64;
export const DEFAULT_ROW_HEIGHT = 40;
export const MIN_ROW_HEIGHT = 32;
/** `#` 행 번호 칸 */
export const NUMBER_COLUMN_WIDTH = 48;
/** 맨 오른쪽 `＋`(열 추가) · 행 연결점(○) 칸 */
export const EDGE_COLUMN_WIDTH = 28;

/** 새 표는 가장 오른쪽 표의 오른쪽에 둔다(R-6). 기본 표 너비보다 조금 넓다 */
export const NEW_TABLE_STEP_X = 1000;
export const FIRST_TABLE_AT = { x: 0, y: 0 } as const;

export const NEW_COLUMN_TITLE = '새 열';
export const CELL_PLACEHOLDER = '/로 서식 선택';
