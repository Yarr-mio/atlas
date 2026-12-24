/** 테이블 카드 크기(px, 캔버스 좌표). 피그마 D13(56% 배율로 그린 144px 카드) */
export const TABLE_WIDTH = 256;
const HEADER_HEIGHT = 44;
const COLUMN_HEAD_HEIGHT = 32;
const FOOTER_HEIGHT = 32;
const ROW_HEIGHT = 33;

/** 아직 그리지 않은 테이블 카드의 크기 어림값 */
export const estimateTableSize = (columnCount: number) => ({
  width: TABLE_WIDTH,
  height:
    HEADER_HEIGHT +
    COLUMN_HEAD_HEIGHT +
    columnCount * ROW_HEIGHT +
    FOOTER_HEIGHT,
});

/** 카드 안 줄의 칸 너비: 키 · 컬럼 · 타입 */
export const COLUMN_GRID = 'grid grid-cols-[44px_1fr_94px] items-center';

export const NEW_TABLE_NAME = 'new_table';
export const NEW_COLUMN_NAME = 'new_column';
