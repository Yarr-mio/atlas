import { useRef } from 'react';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';
import { ErdEditor } from '@/editors/erd';
import { useDocUndo } from '@/shared/undo';

const BOX = { width: 1240, height: 760 };
const PANEL_WIDTH = 320;
export const DRAG_STEPS = 10;

export interface ErdPageProps {
  doc: Y.Doc;
  focusItemId?: string | null;
}

/** 문서 화면처럼 ⌘Z 범위는 본문만이고 오른쪽 패널 자리는 그 밖에 있다 */
export function ErdPage({ doc, focusItemId = null }: ErdPageProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div data-testid="editor" style={{ ...BOX, display: 'flex' }}>
      <FixedPanelSlot width={PANEL_WIDTH}>
        <div ref={scope} style={{ height: '100%' }}>
          <ErdEditor
            doc={doc}
            undoOrigin={undoOrigin}
            focusItemId={focusItemId}
          />
        </div>
      </FixedPanelSlot>
    </div>
  );
}

export const renderErd = (doc: Y.Doc, focusItemId: string | null = null) =>
  render(<ErdPage doc={doc} focusItemId={focusItemId} />);
