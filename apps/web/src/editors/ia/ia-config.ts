/** 항목 상자 크기(px). 이름이 길면 말줄임 */
export const IA_NODE_WIDTH = 144;
export const IA_NODE_HEIGHT = 36;

/** 최상위 ↔ 주요 항목 줄 사이, 주요 항목 열 사이, 목록 항목 사이(px) */
export const IA_ROW_GAP = 48;
export const IA_COLUMN_GAP = 28;
export const IA_LIST_GAP = 8;
/** 목록 한 단계 들여쓰기(px) */
export const IA_INDENT = 20;

/** 이 깊이부터는 위 항목 아래에 들여 쓴 목록으로 쌓는다(C02) */
export const IA_LIST_DEPTH = 2;

/** 이동 연결 끝: 항목 양옆 연결점 */
export const IA_HANDLES = { left: 'left', right: 'right' } as const;
