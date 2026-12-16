import type { ScreenDescriptionView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';

/** 패널 · 핀 층이 함께 쓰는 디스크립션 상태 */
export interface DescriptionsValue {
  /** 살아 있는 디스크립션(만든 순서, 번호 포함) */
  readonly descriptions: readonly ScreenDescriptionView[];
  /** 고른 핀(캔버스에서 보기 · 핀 누르기). 그 요소를 하나만 골랐을 때만 강조한다 */
  readonly active: string | null;
  /** 패널에서 고치는 중인 디스크립션(번호 핀 도구로 막 만든 것 포함) */
  readonly editing: string | null;
  readonly setEditing: (id: string | null) => void;
  /**
   * 화면 디스크립션 새 입력칸을 열어 커서를 둘 화면 프레임(SB-9 스토리보드 `＋ 디스크립션 추가`).
   * 패널 화면 디스크립션 절이 열면서 읽고 지운다
   */
  readonly describing: string | null;
  readonly setDescribing: (frameId: string | null) => void;
  /** 그 핀을 고른다(요소를 고르고 핀을 강조). 화면은 옮기지 않는다 */
  readonly pick: (description: ScreenDescriptionView) => void;
  /** 그 핀으로 화면을 옮기고 요소를 골라 핀을 강조한다(DS-3) */
  readonly show: (description: ScreenDescriptionView) => void;
}

export const DescriptionsContext = createContext<DescriptionsValue | null>(
  null,
);

export function useDescriptionsContext(): DescriptionsValue {
  const value = useContext(DescriptionsContext);
  if (!value) {
    throw new Error('DescriptionsContext 안에서만 쓴다');
  }
  return value;
}
