import { useEffect } from 'react';

const ESCAPE = 'Escape';
const OPEN_POPOVER = '[popover]:popover-open';

/** 담당자 Popover가 열려 있으면 Esc가 Dialog까지 닫지 않게 한다 */
export function useKeepDialogOnPopoverEsc(open: boolean) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ESCAPE) {
        return;
      }
      const popover = document.querySelector(OPEN_POPOVER);
      if (!(popover instanceof HTMLElement)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      popover.hidePopover();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);
}
