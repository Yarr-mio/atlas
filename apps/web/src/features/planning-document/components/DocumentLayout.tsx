import type { ReactNode } from 'react';
import { useState } from 'react';
import { RightPanelSlotProvider } from '@/shared/right-panel';

/**
 * 문서 머리 아래: 본문만 스크롤하고, 오른쪽 패널은 본문을 덮지 않고 폭을 줄인다(POL-9).
 * 좁은 창(lg 미만)에서는 패널을 아래에 붙인다(C+8). 편집기가 RightPanel을 그리지 않으면 자리가 사라진다
 */
export function DocumentLayout({ children }: { children: ReactNode }) {
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
  return (
    <div className="flex min-h-0 flex-1 max-lg:flex-col">
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <RightPanelSlotProvider value={panelSlot}>
          {children}
        </RightPanelSlotProvider>
      </div>
      <div
        ref={setPanelSlot}
        className="shrink-0 border-border-subtle bg-surface empty:hidden lg:w-90 lg:border-l max-lg:h-80 max-lg:border-t"
      />
    </div>
  );
}
