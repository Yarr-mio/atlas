import { type ReactNode, useState } from 'react';
import { RightPanelSlotProvider } from '@/shared/right-panel';

export interface DevDocPanelAreaProps {
  /** 본문. 고정 문서 편집기가 고른 항목의 속성 패널(RightPanel)을 띄울 수 있다 */
  children: ReactNode;
  /** 평소의 문서 패널 */
  panel: ReactNode;
}

/**
 * 본문 + 오른쪽 패널 한 칸. 편집기가 항목 속성(예: ERD 테이블)을 띄우는 동안에는 문서 패널 대신 그것을 보이고,
 * 닫으면 문서 패널이 보던 탭 그대로 돌아온다. 폭이 같아 고를 때 캔버스가 움직이지 않는다
 */
export function DevDocPanelArea({ children, panel }: DevDocPanelAreaProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div className="flex min-h-0 flex-1 max-lg:flex-col">
      <RightPanelSlotProvider value={slot}>{children}</RightPanelSlotProvider>
      <div
        ref={setSlot}
        className="peer relative shrink-0 border-border-subtle bg-surface empty:hidden *:absolute *:inset-0 lg:w-80 lg:border-l max-lg:h-80 max-lg:border-t"
      />
      <div className="contents peer-not-empty:hidden">{panel}</div>
    </div>
  );
}
