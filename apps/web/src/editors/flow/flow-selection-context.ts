import { createContext, useContext } from 'react';

/** 고른 항목과 그 동작. 오른쪽 패널(FL-8 · FL-9) · 작은 막대(FL+4)가 쓴다 */
export interface FlowSelectionContextValue {
  readonly selectedIds: ReadonlySet<string>;
  readonly clear: () => void;
  /** `이 단계에서 연결`: 연결선 도구로 바꾸고 이 단계를 출발로 고른다 */
  readonly connectFrom: (stepId: string) => void;
  /** 고른 항목 지우기(FL-11 확인 창을 거친다) */
  readonly requestDelete: () => void;
}

export const FlowSelectionContext =
  createContext<FlowSelectionContextValue | null>(null);

export function useFlowSelectionContext(): FlowSelectionContextValue {
  const value = useContext(FlowSelectionContext);
  if (!value) {
    throw new Error('FlowSelectionContext 밖에서 불렀다');
  }
  return value;
}

/** 하나만 골랐으면 그 id */
export function onlySelected(ids: ReadonlySet<string>): string | undefined {
  const [only] = ids;
  return ids.size === 1 ? only : undefined;
}
