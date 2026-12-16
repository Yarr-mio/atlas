import { type ReactNode, useState } from 'react';
import { RightPanelSlotProvider } from '@/shared/right-panel';

/** flex 줄 안에 넣는 편집기 칸 + 패널 자리. 문서 화면처럼 패널을 그릴 때만 오른쪽 360px 자리가 생긴다(DocumentLayout) */
export function PanelSlot({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <div className="min-w-0 flex-1">
        <RightPanelSlotProvider value={slot}>{children}</RightPanelSlotProvider>
      </div>
      <div ref={setSlot} className="w-90 shrink-0 empty:hidden" />
    </>
  );
}

/** flex 줄 안에 넣는 편집기 칸 + 늘 width만큼 비워 둔 패널 자리(패널을 열어도 캔버스 폭이 그대로) */
export function FixedPanelSlot({
  width,
  children,
}: {
  width: number;
  children: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <div style={{ flex: 1, minWidth: 0 }}>
        <RightPanelSlotProvider value={slot}>{children}</RightPanelSlotProvider>
      </div>
      <div ref={setSlot} style={{ width }} />
    </>
  );
}

/** 문서 화면처럼 편집기가 패널을 그릴 때만 오른쪽 360px 자리가 생겨 캔버스 폭이 줄어든다(DocumentLayout) */
export function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full">
      <PanelSlot>{children}</PanelSlot>
    </div>
  );
}

/** 요소가 캔버스(React Flow) 안에 다 보이는지 */
export function insideCanvas(element: Element, scope: Element): boolean {
  const canvas = scope.querySelector('.react-flow')!.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  return (
    box.left >= canvas.left &&
    box.top >= canvas.top &&
    box.right <= canvas.right &&
    box.bottom <= canvas.bottom
  );
}
