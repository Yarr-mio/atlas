import {
  addPolicyRow,
  addPolicyTable,
  addScreenNode,
  ensureSchemaVersion,
  seedFlow,
  seedIa,
  selectFlowCanvas,
  selectFlows,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  PAIR_VIEWPORT,
  PairLabel,
  type PairView,
  paneOf,
  pointerIn,
  renderPair,
} from '@/editors/canvas/pointers/testing/collab-pair';
import { DesignCanvasEditor } from '@/editors/design-canvas';
import { FlowEditor } from '@/editors/flow';
import { IaEditor } from '@/editors/ia';
import { PolicyEditor } from '@/editors/policy';
import { useViewport } from '@/shared/testing/viewport';

const { A, B } = PairLabel;
/** 항목 · 막대에 가리지 않는 빈 자리(바탕 왼쪽 위 기준 px) */
const BLANK = { x: 200, y: 200 };
const SETTLE_MS = 500;
const CHAT_LABEL = '한마디 남기기';
const TEXT_LABEL = '텍스트 내용';
const CELL = '1행 정책명';

const chatInput = () => page.getByRole('textbox', { name: CHAT_LABEL });
const flowText = () => page.getByRole('textbox', { name: TEXT_LABEL });

function seedPolicy(doc: Y.Doc): void {
  const { tableId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
}

const seedScreens = (doc: Y.Doc) =>
  addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, width: 300, height: 200 },
  });

const seedService = (doc: Y.Doc) => seedIa(doc, '서비스');

const EDITORS = [
  { name: 'IA', seed: seedService, Editor: IaEditor },
  { name: '정책 정의표', seed: seedPolicy, Editor: PolicyEditor },
  { name: '사용자 흐름', seed: seedFlow, Editor: FlowEditor },
  { name: '화면 설계', seed: seedScreens, Editor: DesignCanvasEditor },
];

const openFlow = () =>
  renderPair(
    (doc) => {
      ensureSchemaVersion(doc);
      seedFlow(doc);
      return selectFlows(doc)[0]!.id;
    },
    ({ doc, undoOrigin }: PairView) => (
      <FlowEditor doc={doc} undoOrigin={undoOrigin} />
    ),
  );

const canvasReady = () =>
  vi.waitFor(() =>
    expect(
      document.querySelectorAll('.react-flow__node').length,
    ).toBeGreaterThan(1),
  );

describe('기획 캔버스 네 곳의 팀원 포인터 · 커서챗 (CM-9 · CM-10)', () => {
  useViewport(PAIR_VIEWPORT);

  it.each(EDITORS)(
    '$name: 팀원 포인터가 보이고 `/`로 커서챗을 보낸다',
    async ({ seed, Editor }) => {
      await renderPair(
        (doc) => {
          ensureSchemaVersion(doc);
          seed(doc);
        },
        ({ doc, undoOrigin }) => <Editor doc={doc} undoOrigin={undoOrigin} />,
      );
      await canvasReady();
      await paneOf(A).hover({ position: BLANK });
      await expect.element(pointerIn(B)).toMatchTextContent('팀원');

      await userEvent.keyboard('/');
      await expect.element(chatInput()).toHaveFocus();
      await userEvent.keyboard('여기 볼까요{Enter}');
      await expect.element(pointerIn(B)).toMatchTextContent('여기 볼까요');
    },
  );

  it('흐름: `/`는 커서챗을 열고 텍스트를 만들지 않는다. 바로 타자 중의 `/`는 글자다(FL-5)', async () => {
    const { doc, seeded: flowId } = await openFlow();
    await canvasReady();
    await paneOf(A).hover({ position: BLANK });
    await userEvent.keyboard('/');
    await expect.element(chatInput()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(chatInput()).not.toBeInTheDocument();
    expect(selectFlowCanvas(doc, flowId).notes).toEqual([]);

    // 0ms 연타: 입력칸이 포커스를 받기 전에 `/`가 온다
    const pane = paneOf(A).element();
    for (const key of ['a', '/', 'b']) {
      pane.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
    }
    await expect.element(flowText()).toHaveValue('a/b');
    expect(chatInput().elements()).toHaveLength(0);
  });

  it('흐름: 같은 흐름을 볼 때만 보이고, 다른 흐름으로 가면 보이지 않는다', async () => {
    await openFlow();
    await canvasReady();
    await paneOf(A).hover({ position: BLANK });
    await expect.element(pointerIn(B)).toBeInTheDocument();

    const other = page.getByTestId(B);
    await other.getByRole('button', { name: '새 흐름' }).click();
    await expect
      .element(other.getByRole('combobox', { name: '흐름' }))
      .toMatchTextContent('흐름 2');
    await paneOf(A).hover({ position: BLANK });
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    expect(pointerIn(B).elements()).toHaveLength(0);
  });

  it('빈 정책 정의표: 가운데 안내 카드 위에서도 포인터가 이어지고 카드에 가리지 않는다', async () => {
    await renderPair(ensureSchemaVersion, ({ doc, undoOrigin }) => (
      <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
    ));
    const cardOf = (label: PairLabel) =>
      page.getByTestId(label).getByRole('region', { name: '빈 정책 정의표' });
    await cardOf(A).hover();
    await expect.element(pointerIn(B)).toMatchTextContent('팀원');
    const layerOf = (element: Element) =>
      Number(getComputedStyle(element).zIndex);
    const pointerLayer = pointerIn(B).element().closest('.z-canvas-overlay')!;
    expect(layerOf(pointerLayer)).toBeGreaterThan(
      layerOf(cardOf(B).element().parentElement!),
    );
  });

  it('정책 셀을 고치는 중의 `/`는 블록 메뉴이고 커서챗을 열지 않는다', async () => {
    await renderPair(
      (doc) => {
        ensureSchemaVersion(doc);
        seedPolicy(doc);
      },
      ({ doc, undoOrigin }) => (
        <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
      ),
    );
    await page.getByTestId(A).getByRole('gridcell', { name: CELL }).click();
    const cell = page.getByRole('textbox', { name: CELL });
    await expect.element(cell).toHaveFocus();
    await userEvent.keyboard('/');
    await expect.element(cell).toHaveTextContent('/');
    expect(chatInput().elements()).toHaveLength(0);
  });
});
