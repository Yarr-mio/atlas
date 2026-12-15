import { addScreenNode, type AddScreenNodeInput } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { LINE_HIT_SLOP } from '@/editors/design-canvas/lib/hit-area';
import { canvasOf } from '@/editors/design-canvas/selection/components/selection-fixture';
import {
  flowNode,
  pointIn,
  waitForNode,
  zoomOf,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';

const VIEWPORT = { width: 1400, height: 1000 };
const BOX = { width: 200, height: 120 };
const GAP = 80;
/** 상자 모서리 빈 곳(마름모 · 타원 바깥) */
const CORNER = 0.08;
/** 선 기본 두께(캔버스 px) */
const LINE_WIDTH = 2;
const HALF = 2;
/** 선에서 여유 밖으로 떨어진 거리(화면 px) */
const FAR = 24;

const UNDER = {
  diamond: '마름모 아래 글',
  ellipse: '타원 아래 글',
  line: '선 아래 글',
} as const;

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

/** 텍스트 위에 같은 상자의 마름모 · 타원 · 선을 겹친다(뒤에 넣은 것이 위). 오른쪽 패널에 가리지 않게 세로로 놓는다 */
function seedOverlaps(doc: Y.Doc) {
  const rect = (row: number) => ({
    x: 0,
    y: row * (BOX.height + GAP),
    ...BOX,
  });
  const over = (
    type: ScreenNodeType,
    row: number,
    name: string,
    under: string,
  ) => {
    add(doc, {
      type: ScreenNodeType.enum.text,
      parent: null,
      rect: rect(row),
      name: under,
      text: '아래 글',
    });
    return add(doc, {
      type,
      parent: null,
      rect: rect(row),
      name,
      ...(type === ScreenNodeType.enum.line
        ? {
            points: [
              { x: 0, y: 0 },
              { x: BOX.width, y: BOX.height },
            ],
          }
        : {}),
    });
  };
  return {
    diamond: over(ScreenNodeType.enum.diamond, 0, '마름모', UNDER.diamond),
    ellipse: over(ScreenNodeType.enum.ellipse, 1, '타원', UNDER.ellipse),
    line: over(ScreenNodeType.enum.line, 2, '선', UNDER.line),
  };
}

const rowOf = (scope: Locator, name: string) =>
  scope.getByRole('tree').getByRole('treeitem', { name, exact: true });

/** 캔버스 위 화면 점을 실제 포인터로 누른다 */
async function pressAt(scope: Locator, at: { x: number; y: number }) {
  const canvas = canvasOf(scope);
  const box = canvas.getBoundingClientRect();
  await page
    .elementLocator(canvas)
    .click({ position: { x: at.x - box.left, y: at.y - box.top } });
}

/** 고른 레이어 행을 보고, 오른쪽 패널이 열려 화면이 옮겨지면 자리 잡을 때까지 기다린다 */
async function expectPicked(scope: Locator, name: string, settle: string) {
  await expect
    .element(rowOf(scope, name))
    .toHaveAttribute('aria-selected', 'true');
  await waitForNode(scope.element(), settle);
}

describe('디자인 캔버스 누르는 자리 (W07-fix3 · 결정 4)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  async function open() {
    const { screen, seeded } = await renderCollabDesignCanvas(seedOverlaps, [
      'a',
    ]);
    const scope = screen.getByTestId('a');
    await waitForNode(scope.element(), seeded.line);
    return { scope, seeded };
  }

  it('마름모 · 타원은 그려진 모양만 눌린다: 상자 모서리 빈 곳을 누르면 아래 텍스트가 골라진다', async () => {
    const { scope, seeded } = await open();
    const diamond = () => flowNode(scope.element(), seeded.diamond);
    const ellipse = () => flowNode(scope.element(), seeded.ellipse);

    await pressAt(scope, pointIn(diamond(), CORNER, CORNER));
    await expectPicked(scope, UNDER.diamond, seeded.diamond);
    await pressAt(scope, pointIn(diamond()));
    await expectPicked(scope, '마름모', seeded.diamond);

    await waitForNode(scope.element(), seeded.ellipse);
    await pressAt(scope, pointIn(ellipse(), 1 - CORNER, 1 - CORNER));
    await expectPicked(scope, UNDER.ellipse, seeded.ellipse);
    await pressAt(scope, pointIn(ellipse()));
    await expectPicked(scope, '타원', seeded.ellipse);
  });

  it('선은 화면 기준 몇 px 여유 안을 누르면 골라지고, 그 밖 · 상자 모서리는 아래 텍스트가 골라진다', async () => {
    const { scope, seeded } = await open();
    const picked = (name: string) => expectPicked(scope, name, seeded.line);
    /** 선 가운데에서 선에 수직으로 distance(화면 px)만큼 떨어진 점 */
    const off = (distance: number) => {
      const line = flowNode(
        scope.element(),
        seeded.line,
      ).getBoundingClientRect();
      const length = Math.hypot(line.width, line.height);
      return {
        x: line.left + line.width / HALF - (line.height / length) * distance,
        y: line.top + line.height / HALF + (line.width / length) * distance,
      };
    };
    /** 그려진 선 바깥이지만 여유 안 */
    const nearby =
      (LINE_WIDTH * zoomOf(scope.element())) / HALF + LINE_HIT_SLOP / HALF;

    await pressAt(scope, off(nearby));
    await picked('선');
    await pressAt(scope, off(FAR));
    await picked(UNDER.line);
    await pressAt(scope, off(-nearby));
    await picked('선');
    const line = flowNode(scope.element(), seeded.line).getBoundingClientRect();
    await pressAt(scope, { x: line.right - FAR, y: line.top + FAR / HALF });
    await picked(UNDER.line);
  });
});
