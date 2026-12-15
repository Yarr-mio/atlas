import { addFlowStep } from '@polaris/doc-model';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import {
  insideCanvas,
  PanelLayout,
} from '@/editors/canvas/testing/panel-layout';
import { FlowEditor } from '@/editors/flow';
import {
  seededDoc,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';
import { useDocUndo } from '@/shared/undo';

const BOX = { width: 1200, height: 760 };
const PANEL_WIDTH = 360;
/** 맞춤 보기에서 캔버스 오른쪽 끝에 오도록 시작 단계에서 멀리 둔다 */
const FAR_RIGHT = { x: 900, y: 0 };

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <PanelLayout>
        <FlowEditor doc={doc} undoOrigin={undoOrigin} />
      </PanelLayout>
    </div>
  );
}

describe('사용자 흐름 패널 가림', () => {
  useDesktopViewport();

  it('캔버스 오른쪽 끝 단계를 고르면 패널이 열린 뒤에도 그 단계와 작은 막대가 보인다(결정 3 · O2)', async () => {
    const { doc, flowId } = seededDoc();
    addFlowStep(doc, { flowId, stepType: 'action', at: FAR_RIGHT });
    const screen = await render(<Editor doc={doc} />);
    const scope = screen.getByTestId('editor').element();
    const step = screen.getByRole('group', { name: '행동 단계' });
    await expect.element(step).toBeVisible();
    const canvasRight = scope
      .querySelector('.react-flow')!
      .getBoundingClientRect().right;
    expect(step.element().getBoundingClientRect().right).toBeGreaterThan(
      canvasRight - PANEL_WIDTH,
    );

    await step.click();

    const bar = screen.getByRole('toolbar', { name: '단계 막대' });
    await expect.element(bar).toBeVisible();
    await expect.poll(() => insideCanvas(step.element(), scope)).toBe(true);
    await expect.poll(() => insideCanvas(bar.element(), scope)).toBe(true);
  });
});
