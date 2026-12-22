import { useRef, useState } from 'react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { RightPanelSlotProvider } from '@/shared/right-panel';

/** 편집기 브라우저 테스트용 패널 자리와 실행 취소 범위 */
export function QaTcPanelHost({
  qaCaseId,
  readOnly = false,
  collabUrl,
  panelSheet,
  panelRow,
}: {
  qaCaseId: string;
  readOnly?: boolean;
  collabUrl: string;
  panelSheet?: string;
  panelRow?: string;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [panel, setPanel] = useState(
    panelSheet && panelRow ? { sheet: panelSheet, row: panelRow } : null,
  );
  return (
    <div ref={scope} className="flex h-[640px]">
      <div className="min-w-0 flex-1 overflow-auto">
        <RightPanelSlotProvider value={slot}>
          <QaTcEditor
            ws="atlas"
            projectKey="atlas"
            qaCaseId={qaCaseId}
            readOnly={readOnly}
            collabUrl={collabUrl}
            undoScope={scope}
            panelSheet={panel?.sheet}
            panelRow={panel?.row}
            onOpenPanel={(sheet, row) => setPanel({ sheet, row })}
            onClosePanel={() => setPanel(null)}
          />
        </RightPanelSlotProvider>
      </div>
      <PanelSlot setSlot={setSlot} />
    </div>
  );
}

function PanelSlot({
  setSlot,
}: {
  setSlot: (slot: HTMLElement | null) => void;
}) {
  return <div ref={setSlot} className="w-90 shrink-0 empty:hidden" />;
}
