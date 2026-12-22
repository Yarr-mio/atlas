import { useState, type ReactNode, type RefObject } from 'react';
import { RightPanelSlotProvider } from '@/shared/right-panel';

/** QA 상세 본문과 오른쪽 TC 패널 자리 */
export function QaCaseDetailLayout({
  undoScope,
  children,
}: {
  undoScope: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
  return (
    <div ref={undoScope} className="flex h-full min-h-0 max-lg:flex-col">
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
