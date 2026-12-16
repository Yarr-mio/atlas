import { type RefObject, useEffect } from 'react';
import { isIaKeyTarget } from '@/editors/ia/lib/ia-key-target';
import { useRightPanelSlot } from '@/shared/right-panel';

const ESCAPE = 'Escape';
const F2 = 'F2';

export interface IaKeysInput {
  /** 편집기 바탕. 이 안(과 오른쪽 패널)에서 온 키만 받는다 */
  scope: RefObject<Element | null>;
  /** Esc: 선택과 이동 연결 고르기를 모두 푼다(IA-12) */
  onEscape: () => void;
  /** F2: 고른 항목 이름 고치기(IA-5) */
  onRename: () => void;
}

/** IA 단축키. 입력칸 · 열린 창 · 선택 상자 안에서 친 키는 건드리지 않는다 */
export function useIaKeys({ scope, onEscape, onRename }: IaKeysInput): void {
  const panel = useRightPanelSlot();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isIaKeyTarget(event.target, scope.current, panel)) {
        return;
      }
      if (event.key === ESCAPE) {
        onEscape();
      } else if (event.key === F2) {
        event.preventDefault();
        onRename();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [scope, panel, onEscape, onRename]);
}
