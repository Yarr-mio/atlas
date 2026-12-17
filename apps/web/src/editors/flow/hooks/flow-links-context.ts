import { createContext, useContext } from 'react';
import type { ScreenSource } from '@/editors/links';

/** 단계 패널이 쓰는 문서 밖 연결(FL-8 · SP-11): 화면 설계의 화면 · 요소, 연결 명세 열기, 지금 흐름 이름 */
export interface FlowLinksValue {
  /** 아직 못 읽었거나 문서 화면 밖이면 null */
  readonly screens: ScreenSource | null;
  /** 디자인 캔버스에서 그 화면 · 요소의 연결 명세를 연다. 문서 화면 밖이면 null */
  readonly openSpec: ((nodeId: string) => void) | null;
  /** "A · 공고 저장" */
  readonly flowLabel: string;
}

const NONE: FlowLinksValue = { screens: null, openSpec: null, flowLabel: '' };

export const FlowLinksContext = createContext<FlowLinksValue>(NONE);

export function useFlowLinks(): FlowLinksValue {
  return useContext(FlowLinksContext);
}
