import type { LinkTarget } from '@polaris/schema';
import { createContext, useContext } from 'react';
import type { ContractSources } from '@/editors/links/dev/lib/contract-sources';

export interface ContractSourcesState {
  /** 받기 전이면 undefined */
  sources: ContractSources | undefined;
  /** 보여 줄 것이 없는데 읽지 못했다 */
  failed: boolean;
  reload: () => void;
}

const NONE: readonly LinkTarget[] = [];
/** API 명세 · ERD 밖: 이어질 엔드포인트 · 테이블이 없다 */
const NOTHING: ContractSourcesState = {
  sources: new Map(),
  failed: false,
  reload: () => undefined,
};

export const ContractSourcesContext =
  createContext<ContractSourcesState>(NOTHING);

/** 지금 연 공통 문서의 엔드포인트 · 테이블을 이은 기획 항목들 */
export function useContractSources(): ContractSourcesState {
  return useContext(ContractSourcesContext);
}

/** 이 엔드포인트 · 테이블을 이은 기획 항목. 받기 전 · 실패하면 빈 목록 */
export function useItemSources(itemKey: string): readonly LinkTarget[] {
  return useContractSources().sources?.get(itemKey) ?? NONE;
}
