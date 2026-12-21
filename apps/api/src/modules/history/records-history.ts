import { DEV_DOC_DOCUMENT_TYPE } from '@polaris/schema';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 이 문서의 저장을 L2 변경 이력에 남길지 */
export type HistoryJudge = (target: StoreTarget) => boolean;

/** 개발 문서만 기록한다(2026-12-04 사용자 결정). 기획 문서는 L3 버전 비교가 대신한다 */
export const recordsHistory: HistoryJudge = (target) =>
  target.documentType === DEV_DOC_DOCUMENT_TYPE;

export const HISTORY_JUDGE = Symbol('HISTORY_JUDGE');
