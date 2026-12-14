import {
  insertItem,
  selectCanvasNodes,
  setCanvasRect,
} from '@polaris/doc-model';
import { Download, Link2, Plus } from 'lucide-react';
import { useEffect } from 'react';
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  Canvas,
  CANVAS_DRAG_HANDLE_CLASS,
  type CanvasEdgeView,
  CanvasHandle,
  CanvasHandleSide,
  type CanvasProps,
  LOD_ZOOM,
} from '@/editors/canvas';
import { useCollabDocument } from '@/shared/collab';

const DRAG = { x: 60, y: 40 };
const DRAG_STEPS = 10;
/** 캔버스를 쓰는 데스크톱 폭. 기본 테스트 창(414px)은 도구 모음과 확대 조절이 겹친다 */
const VIEWPORT = { width: 1024, height: 900 };
const BOX = { width: 800, height: 400 };
const PERCENT = 100;
const MAX_ZOOM_OUT_CLICKS = 20;
/** 전체 보기가 100% 아래로 내려가게 멀리 둔다 */
const FAR = { x: 1200, y: 600 };
/** 확대 조절에 가리지 않는 곳 */
const NEAR = { x: 360, y: 160 };
/** 비율 글자가 정수 %라 생기는 오차 */
const WIDTH_TOLERANCE_PX = 8;

/** 공통 캔버스를 보여 주는 테스트용 문서: 제목(끌기 손잡이) + 연결점 하나인 카드 */
function renderCard(id: string) {
  return (
    <div className="w-60 rounded-card border border-border bg-surface">
      <div className={`${CANVAS_DRAG_HANDLE_CLASS} p-2`}>카드</div>
      <div className="relative p-2">
        행
        <CanvasHandle
          id={`${id}-row`}
          side={CanvasHandleSide.Right}
          label="연결점"
        />
      </div>
    </div>
  );
}

function Frame({
  testId,
  ...props
}: Omit<CanvasProps, 'renderNode'> & { testId: string }) {
  return (
    <div data-testid={testId} style={BOX}>
      <Canvas renderNode={renderCard} {...props} />
    </div>
  );
}

function CollabFrame({
  label,
  documentId,
  onSynced,
}: {
  label: string;
  documentId: string;
  onSynced?: (doc: Y.Doc) => void;
}) {
  const collab = useCollabDocument(documentId, inject('collabUrl'));
  const { synced } = collab.connection;
  useEffect(() => {
    if (synced) {
      onSynced?.(collab.doc);
    }
  }, [synced, collab.doc, onSynced]);
  return <Frame testId={label} doc={collab.doc} />;
}

function place(doc: Y.Doc, id: string, at: { x: number; y: number }): void {
  doc.transact(() => {
    insertItem(doc, { id, fields: {} });
    setCanvasRect(doc, id, at);
  });
}

function twoCards(at = FAR): { doc: Y.Doc; first: string; second: string } {
  const doc = new Y.Doc();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  place(doc, first, { x: 0, y: 0 });
  place(doc, second, at);
  return { doc, first, second };
}

function nodeIn(frame: Element, id: string): HTMLElement {
  const node = frame.querySelector<HTMLElement>(
    `.react-flow__node[data-id="${id}"]`,
  );
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

const zoomPercent = (frame: Element) =>
  Number.parseInt(
    frame.querySelector('output[aria-label="확대 비율"]')?.textContent ?? '',
    10,
  );

describe('공통 캔버스', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('두 provider: 한쪽에서 노드를 끌면 다른 쪽 위치가 같아진다', async () => {
    const documentId = crypto.randomUUID();
    const id = crypto.randomUUID();
    let docA: Y.Doc | undefined;
    let docB: Y.Doc | undefined;
    const screen = await render(
      <>
        <CollabFrame
          label="a"
          documentId={documentId}
          onSynced={(doc) => {
            docA = doc;
          }}
        />
        <CollabFrame
          label="b"
          documentId={documentId}
          onSynced={(doc) => {
            docB = doc;
          }}
        />
      </>,
    );
    await vi.waitFor(() => expect(docA && docB).toBeTruthy());
    place(docA!, id, { x: 0, y: 0 });
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await vi.waitFor(() => nodeIn(b.element(), id));

    const handle = a.getByText('카드');
    const from = handle.element().getBoundingClientRect();
    const frame = a.element().getBoundingClientRect();
    await userEvent.dragAndDrop(handle, a, {
      targetPosition: {
        x: from.left - frame.left + from.width / 2 + DRAG.x,
        y: from.top - frame.top + from.height / 2 + DRAG.y,
      },
      steps: DRAG_STEPS,
    });

    await vi.waitFor(() => {
      const [inA] = selectCanvasNodes(docA!);
      const [inB] = selectCanvasNodes(docB!);
      expect(inA?.x).toBeGreaterThan(0);
      expect(inB).toEqual(inA);
    });
    const [moved] = selectCanvasNodes(docB!);
    await vi.waitFor(() =>
      expect(nodeIn(b.element(), id).style.transform).toBe(
        `translate(${moved!.x}px, ${moved!.y}px)`,
      ),
    );
  });

  it('확대 · 축소 · 전체 보기가 비율을 바꾼다', async () => {
    const { doc } = twoCards();
    const screen = await render(<Frame testId="c" doc={doc} />);
    const frame = screen.getByTestId('c');
    await expect
      .element(frame.getByTestId('canvas-node').first())
      .toBeVisible();
    await vi.waitFor(() =>
      expect(zoomPercent(frame.element())).toBeLessThan(PERCENT),
    );
    const fitted = zoomPercent(frame.element());

    await frame.getByRole('button', { name: '확대' }).click();
    await vi.waitFor(() =>
      expect(zoomPercent(frame.element())).toBeGreaterThan(fitted),
    );
    await frame.getByRole('button', { name: '축소' }).click();
    await frame.getByRole('button', { name: '축소' }).click();
    await vi.waitFor(() =>
      expect(zoomPercent(frame.element())).toBeLessThan(fitted),
    );
    await frame.getByRole('button', { name: '전체 보기' }).click();
    await vi.waitFor(() => expect(zoomPercent(frame.element())).toBe(fitted));
  });

  it('도구 모음: 보조 동작 아이콘 버튼 · 툴팁 · 구분선 · 만들기 버튼', async () => {
    const { doc } = twoCards();
    const onCsv = vi.fn();
    const onCreate = vi.fn();
    const screen = await render(
      <Frame
        testId="t"
        doc={doc}
        count="표 2 · 표 관계 0 · 행 관계 0"
        toolbar={{
          actions: [
            { label: 'CSV 가져오기', icon: <Download />, onClick: onCsv },
            { label: '관계 연결', icon: <Link2 />, onClick: vi.fn() },
          ],
          create: { label: '표 추가', icon: <Plus />, onClick: onCreate },
        }}
      />,
    );
    const toolbar = screen.getByRole('toolbar', { name: '캔버스 도구' });
    const csv = toolbar.getByRole('button', { name: 'CSV 가져오기' });
    await expect.element(csv).toBeVisible();
    await expect
      .element(toolbar.getByRole('button', { name: '관계 연결' }))
      .toBeVisible();
    await expect
      .element(screen.getByText('표 2 · 표 관계 0 · 행 관계 0'))
      .toBeVisible();

    const tooltip = toolbar
      .getByRole('tooltip', { includeHidden: true })
      .filter({ hasText: 'CSV 가져오기' });
    await expect.element(tooltip).not.toBeVisible();
    await csv.hover();
    await expect.element(tooltip).toBeVisible();

    await csv.click();
    await toolbar.getByRole('button', { name: '표 추가' }).click();
    expect(onCsv).toHaveBeenCalledOnce();
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('노드 · 선을 하나만 고르고 빈 곳을 누르면 해제된다', async () => {
    const { doc, first, second } = twoCards(NEAR);
    const edges: CanvasEdgeView[] = [
      {
        id: crypto.randomUUID(),
        source: first,
        sourceHandle: `${first}-row`,
        target: second,
        targetHandle: `${second}-row`,
      },
    ];
    const screen = await render(<Frame testId="s" doc={doc} edges={edges} />);
    const frame = screen.getByTestId('s').element();
    await vi.waitFor(() =>
      expect(frame.querySelector('.react-flow__edge')).not.toBeNull(),
    );

    await screen.getByTestId('s').getByText('카드').first().click();
    await vi.waitFor(() =>
      expect(nodeIn(frame, first).classList).toContain('selected'),
    );
    await screen.getByTestId('s').getByText('카드').nth(1).click();
    await vi.waitFor(() => {
      expect(nodeIn(frame, second).classList).toContain('selected');
      expect(nodeIn(frame, first).classList).not.toContain('selected');
    });
    await userEvent.click(frame.querySelector('.react-flow__pane')!, {
      position: { x: 5, y: 5 },
    });
    await vi.waitFor(() =>
      expect(frame.querySelectorAll('.react-flow__node.selected')).toHaveLength(
        0,
      ),
    );
  });

  it(`LOD: ${LOD_ZOOM * PERCENT}% 아래에서는 카드 내용 대신 단순 상자를 그린다`, async () => {
    const { doc } = twoCards();
    const screen = await render(<Frame testId="l" doc={doc} />);
    const frame = screen.getByTestId('l');
    await expect
      .element(frame.getByTestId('canvas-node').first())
      .toBeVisible();
    const card = frame.getByTestId('canvas-node').first().element();
    const canvasWidth =
      card.getBoundingClientRect().width /
      (zoomPercent(frame.element()) / PERCENT);

    const zoomOut = frame.getByRole('button', { name: '축소' });
    for (let click = 0; click < MAX_ZOOM_OUT_CLICKS; click += 1) {
      if (zoomPercent(frame.element()) < LOD_ZOOM * PERCENT) {
        break;
      }
      await zoomOut.click();
    }
    await expect
      .element(frame.getByTestId('canvas-simple-node').first())
      .toBeVisible();
    expect(frame.getByTestId('canvas-node').elements()).toHaveLength(0);
    expect(frame.getByText('카드').elements()).toHaveLength(0);
    const box = frame.getByTestId('canvas-simple-node').first().element();
    const boxWidth =
      box.getBoundingClientRect().width /
      (zoomPercent(frame.element()) / PERCENT);
    expect(Math.abs(boxWidth - canvasWidth)).toBeLessThan(WIDTH_TOLERANCE_PX);

    await frame.getByRole('button', { name: '전체 보기' }).click();
    await expect
      .element(frame.getByTestId('canvas-node').first())
      .toBeVisible();
  });
});
