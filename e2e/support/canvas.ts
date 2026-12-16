import { expect, type Locator, type Page } from '@playwright/test';

const LAYER_ID_ATTR = 'data-layer-id';
const DRAG_STEPS = 6;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect extends Point {
  readonly width: number;
  readonly height: number;
}

/** 디자인 캔버스 화면을 읽고 조작하는 도구. 좌표는 캔버스 영역 왼쪽 위 기준 화면 px */
export class DesignCanvas {
  readonly page: Page;
  readonly pane: Locator;
  readonly toolbar: Locator;
  readonly tree: Locator;
  readonly rows: Locator;
  readonly zoom: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pane = page.getByRole('application');
    this.toolbar = page.getByRole('toolbar', { name: '디자인 도구' });
    this.tree = page.getByRole('tree', { name: '레이어' });
    this.rows = this.tree.getByRole('treeitem');
    this.zoom = page.getByRole('status', { name: '확대 비율' });
  }

  async press(keys: string): Promise<void> {
    await this.page.keyboard.press(keys);
  }

  async origin(): Promise<Point> {
    const box = await this.pane.boundingBox();
    expect(box).not.toBeNull();
    return { x: box!.x, y: box!.y };
  }

  async drag(from: Point, to: Point): Promise<void> {
    const o = await this.origin();
    const { mouse } = this.page;
    await mouse.move(o.x + from.x, o.y + from.y);
    await mouse.down();
    await mouse.move(o.x + to.x, o.y + to.y, { steps: DRAG_STEPS });
    await mouse.up();
  }

  async click(at: Point, modifiers: readonly string[] = []): Promise<void> {
    const o = await this.origin();
    const { keyboard, mouse } = this.page;
    for (const key of modifiers) {
      await keyboard.down(key);
    }
    await mouse.click(o.x + at.x, o.y + at.y);
    for (const key of [...modifiers].reverse()) {
      await keyboard.up(key);
    }
  }

  /** 도구 키를 누르고 끌어 그린다. 그린 뒤 레이어 수가 하나 늘어날 때까지 기다린다 */
  async draw(key: string, rect: Rect): Promise<void> {
    const before = await this.rows.count();
    await this.press(key);
    await this.drag(rect, { x: rect.x + rect.width, y: rect.y + rect.height });
    await expect(this.rows).toHaveCount(before + 1);
  }

  /** 배율 움직임(애니메이션)이 멈춘 뒤의 배율 글자 */
  async settledZoom(): Promise<string> {
    let last = '';
    await expect
      .poll(async () => {
        const now = (await this.zoom.textContent()) ?? '';
        const settled = now === last;
        last = now;
        return settled;
      })
      .toBe(true);
    return last;
  }

  pressedTool(): Locator {
    return this.toolbar.locator('[aria-pressed="true"]');
  }

  async layerIds(): Promise<string[]> {
    return this.rows.evaluateAll(
      (rows, attr) => rows.map((row) => row.getAttribute(attr) ?? ''),
      LAYER_ID_ATTR,
    );
  }

  async layerNames(): Promise<string[]> {
    return this.rows.evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('aria-label') ?? ''),
    );
  }

  selectedRows(): Locator {
    return this.tree.locator('[role="treeitem"][aria-selected="true"]');
  }

  node(id: string): Locator {
    return this.page.locator(`.react-flow__node[data-id="${id}"]`);
  }

  /** 노드의 화면 상자(캔버스 영역 기준) */
  async box(id: string): Promise<Rect> {
    const o = await this.origin();
    const box = await this.node(id).boundingBox();
    expect(box).not.toBeNull();
    return {
      x: Math.round(box!.x - o.x),
      y: Math.round(box!.y - o.y),
      width: Math.round(box!.width),
      height: Math.round(box!.height),
    };
  }

  /** 캔버스에서 노드 가운데를 눌러 고른다(Shift면 더한다). 키 입력은 캔버스가 받는다 */
  async pick(id: string, add = false): Promise<void> {
    const box = await this.box(id);
    await this.click(
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      add ? ['Shift'] : [],
    );
    await expect(
      this.tree.locator(`[${LAYER_ID_ATTR}="${id}"]`),
    ).toHaveAttribute('aria-selected', 'true');
  }
}

const FIRST_RECT: Rect = { x: 60, y: 80, width: 80, height: 60 };

/** 첫 레이어를 그리면 화면이 그 레이어로 맞춰진다(처음 맞춤). 움직임이 멈출 때까지 기다린다 */
export async function settledBox(
  canvas: DesignCanvas,
  id: string,
): Promise<Rect> {
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await canvas.box(id));
      const settled = now === last;
      last = now;
      return settled;
    })
    .toBe(true);
  return JSON.parse(last) as Rect;
}

/**
 * 겹치지 않는 사각형 셋(100% 배율)을 그리고 레이어 id를 그린 순서로 돌려준다.
 * 첫째 기준으로 둘째는 왼쪽 위, 셋째는 아래에 놓는다
 */
export async function drawRects(canvas: DesignCanvas): Promise<string[]> {
  await canvas.draw('r', FIRST_RECT);
  const [first] = await canvas.layerIds();
  const a = await settledBox(canvas, first!);
  await canvas.draw('r', {
    x: a.x - 240,
    y: a.y - 160,
    width: 100,
    height: 40,
  });
  await canvas.draw('r', { x: a.x - 120, y: a.y + 120, width: 60, height: 90 });
  await canvas.press('Escape');
  return canvas.layerIds();
}

/** 텍스트 도구로 글자 레이어를 하나 만든다 */
export async function addText(
  canvas: DesignCanvas,
  at: Point,
  text: string,
): Promise<void> {
  const before = await canvas.rows.count();
  await canvas.press('t');
  await canvas.click(at);
  const field = canvas.page.getByRole('textbox', { name: '텍스트 내용' });
  await expect(field).toBeFocused();
  await field.fill(text);
  await canvas.press('Enter');
  await expect(canvas.rows).toHaveCount(before + 1);
}

/** F → 모바일 크기로 프레임을 하나 만들고 화면 맞춤이 멈춘 뒤 그 상자를 돌려준다 */
export async function addFrame(
  canvas: DesignCanvas,
): Promise<{ id: string; box: Rect }> {
  await canvas.press('f');
  await canvas.page
    .getByRole('menu', { name: '프레임 크기' })
    .getByRole('menuitem', { name: /모바일 · 390/ })
    .click();
  await expect(canvas.rows).toHaveCount(1);
  const [id] = await canvas.layerIds();
  return { id: id!, box: await settledBox(canvas, id!) };
}
