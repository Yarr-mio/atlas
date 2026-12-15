import type { PolicyRelationKind } from '@polaris/schema';
import { createContext, useContext } from 'react';

/** `관계 연결`(POL-7)로 고르는 끝: 표 머리(표 id) 또는 행 연결점(행 id) */
export interface RelationLinkTarget {
  readonly kind: PolicyRelationKind;
  readonly id: string;
}

export interface RelationLinking {
  /** 고른 시작. 없으면 시작을 고를 차례 */
  readonly start: RelationLinkTarget | null;
  readonly pick: (target: RelationLinkTarget) => void;
}

/** 관계 연결 중일 때만 값이 있다. 표 머리 · 행 연결점이 고르기 단추를 그린다 */
export const RelationLinkingContext = createContext<RelationLinking | null>(
  null,
);

export function useRelationLinkingContext(): RelationLinking | null {
  return useContext(RelationLinkingContext);
}
