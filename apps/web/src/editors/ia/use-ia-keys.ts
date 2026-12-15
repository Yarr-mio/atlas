import { useEffect } from 'react';

const ESCAPE = 'Escape';
const F2 = 'F2';

export interface IaKeysInput {
  /** Esc: 선택과 이동 연결 고르기를 모두 푼다(IA-12) */
  onEscape: () => void;
  /** F2: 고른 항목 이름 고치기(IA-5) */
  onRename: () => void;
}

export function useIaKeys({ onEscape, onRename }: IaKeysInput): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ESCAPE) {
        onEscape();
      } else if (event.key === F2) {
        event.preventDefault();
        onRename();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onEscape, onRename]);
}
