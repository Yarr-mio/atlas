import { createContext, useContext } from 'react';

/** 연결 명세 절(10절)이 편집기와 함께 쓰는 상태. 선택이 바뀌어 패널이 다시 그려져도 펼침이 남는다 */
export interface LinkedSpecValue {
  readonly open: boolean;
  /** 펼치면 그때의 선택 · 확대 · 위치를 기억한다(SP-10) */
  readonly setOpen: (open: boolean) => void;
  /** 기억한 설계 위치가 있는지 */
  readonly canReturn: boolean;
  /** `설계 위치로 돌아가기`(SP-10): 펼치기 전 선택 · 확대 · 위치로 돌아가고 절을 접는다 */
  readonly returnToDesign: () => void;
  /** `요소 보기`: 그 노드를 골라 화면에 보이게 한다 */
  readonly reveal: (nodeId: string) => void;
  /** 그 노드를 골라 보여 주고 연결 명세를 펼친다(캔버스 열기 요청 CanvasFocus의 연결 명세, SP-11) */
  readonly openOn: (nodeId: string) => void;
  /** openOn으로 펼친 뒤 패널을 아직 그 절로 스크롤하지 않았다(결정 8). 머리를 눌러 펼칠 때는 false */
  readonly scrollPending: boolean;
  /** 그 절로 스크롤했다 */
  readonly scrolled: () => void;
}

export const LinkedSpecContext = createContext<LinkedSpecValue | null>(null);

export function useLinkedSpecContext(): LinkedSpecValue {
  const value = useContext(LinkedSpecContext);
  if (!value) {
    throw new Error('LinkedSpecContext 안에서만 쓴다');
  }
  return value;
}
