import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 이 문서의 저장을 L2 변경 이력에 남길지 */
export type HistoryJudge = (target: StoreTarget) => boolean;

/**
 * 개발 문서만 기록한다(2026-12-04 사용자 결정). 지금 문서는 모두 기획 문서라 false.
 * 개발 문서 종류가 생기면(W11) 여기서 가른다
 */
export const recordsHistory: HistoryJudge = () => false;

export const HISTORY_JUDGE = Symbol('HISTORY_JUDGE');
