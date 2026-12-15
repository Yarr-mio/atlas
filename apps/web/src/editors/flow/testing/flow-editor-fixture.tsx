import {
  ensureSchemaVersion,
  type FlowStepView,
  seedFlow,
  selectFlowCanvas,
  selectFlows,
} from '@polaris/doc-model';
import { useRef, useState } from 'react';
import { afterAll, beforeAll, expect } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { FlowEditor } from '@/editors/flow';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
// 리뷰(2026-12-17): 여기 두던 UNDO_KEYS를 shared/testing/keys로 옮겼다(테스트 18곳 공통)
export const DRAG_STEPS = 10;
/** 빈 캔버스 자리(시작 단계 · 막대에 가리지 않는 곳, 캔버스 왼쪽 위 기준 px) */
export const EMPTY_SPOT = { x: 260, y: 520 };
export const OTHER_SPOT = { x: 900, y: 520 };
/** 맞춤 보기가 끝나 단계가 가운데 왔는지 보는 오차(px) */
export const FIT_TOLERANCE = 4;
/** 1280 창에서 사이드바(256)를 뺀 문서 화면 폭(W05 브리핑 O3 재현 조건) */
export const APP_WIDTH_AT_1280 = 1024;

/** 두 화면 사각형이 겹치는지 */
export const overlaps = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

interface EditorProps {
  doc: Y.Doc;
  width: number;
}

/** 문서 화면처럼 ⌘Z 범위를 둔 흐름 편집기 */
function Editor({ doc, width }: EditorProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={{ ...BOX, width }}>
      <FlowEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

const PANEL_WIDTH = 360;

/** 문서 화면처럼 오른쪽 패널 자리를 둔 흐름 편집기(DocumentLayout) */
function PanelEditor({ doc, width }: EditorProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div
      ref={scope}
      data-testid="editor"
      style={{ ...BOX, width, display: 'flex' }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <RightPanelSlotProvider value={slot}>
          <FlowEditor doc={doc} undoOrigin={undoOrigin} />
        </RightPanelSlotProvider>
      </div>
      <div ref={setSlot} style={{ width: PANEL_WIDTH }} />
    </div>
  );
}

/** 빈 흐름 문서(C24): "흐름 1" + 시작 단계 */
export function seededDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedFlow(doc);
  const flowId = selectFlows(doc)[0]!.id;
  return { doc, flowId };
}

export const stepsOf = (doc: Y.Doc, flowId: string): readonly FlowStepView[] =>
  selectFlowCanvas(doc, flowId).steps;
export const edgesOf = (doc: Y.Doc, flowId: string) =>
  selectFlowCanvas(doc, flowId).edges;

export async function renderEditor(
  doc: Y.Doc,
  { panel = false, width = BOX.width } = {},
) {
  const screen = await render(
    panel ? (
      <PanelEditor doc={doc} width={width} />
    ) : (
      <Editor doc={doc} width={width} />
    ),
  );
  await expect
    .element(screen.getByRole('group', { name: '시작 단계' }))
    .toBeVisible();
  const pane = page.elementLocator(
    screen.getByTestId('editor').element().querySelector('.react-flow__pane')!,
  );
  return { screen, pane };
}

/** 캔버스를 쓰는 데스크톱 창 크기 */
export function useDesktopViewport() {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));
}
