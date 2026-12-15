/** 항목 상자 크기(px). 이름이 길면 말줄임 */
export const IA_NODE_WIDTH = 144;
export const IA_NODE_HEIGHT = 36;

/** 최상위 ↔ 주요 항목 줄 사이, 주요 항목 열 사이, 목록 항목 사이(px) */
export const IA_ROW_GAP = 48;
export const IA_COLUMN_GAP = 28;
export const IA_LIST_GAP = 8;
/** 목록 한 단계 들여쓰기(px) */
export const IA_INDENT = 20;

// 리뷰(2026-12-17): 아무도 쓰지 않던 IA_LIST_DEPTH를 지웠다(ia-layout은 목록 깊이를 walk(column.id, 1)로 직접 센다 — 고치지 않은 발견에 적음)

/** 이동 연결 끝: 항목 양옆 연결점 */
export const IA_HANDLES = { left: 'left', right: 'right' } as const;
