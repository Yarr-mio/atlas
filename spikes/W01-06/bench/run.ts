import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

const PORT = 4706;
const BASE = `http://localhost:${PORT}`;
const ENGINES = ['xyflow', 'tldraw', 'custom'];
const COUNTS = (process.env.COUNTS ?? '100,1000,3000').split(',').map(Number);
const FUNCTIONAL_COUNT = 100;
const PAN_FRAMES = 120;
const REMOTE_SAMPLES = 15;
const VIEWPORT = { width: 1440, height: 900 };
const BOOT_TIMEOUT_MS = 120_000;
const ORIGIN_OFFSET = 100;
const HEADER_CENTER = { x: 110, y: 18 };
const DRAG = { dx: 100, dy: 50, steps: 10 };
const WHEEL_DELTA = 200;
const DRAG_TOLERANCE_PX = 15;
const TYPED = '가나';

interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

type SpikeWindow = Window & {
  __spike: {
    handle: {
      setViewport(v: Viewport): void;
      getViewport(): Viewport;
      getSelection(): string[];
      rowPort(card: string, row: number): { x: number; y: number } | null;
      rowInput(card: string, row: number): HTMLInputElement | null;
      cardElement(card: string): Element | null;
      beginConnect(): void;
    };
    importMs: number;
    mountMs: number;
    heapMb(): number | null;
    measurePan(mode: 'actual' | 'fit', frames: number): Promise<unknown>;
    measureRemote(samples: number): Promise<unknown>;
    card(id: string): { x: number; y: number; rows: string[] } | null;
    links(): { from: { card: string; row: number }; to: { card: string; row: number } }[];
    undo(): void;
    resetUpdates(): void;
    localUpdates(): number;
  };
};

async function open(page: Page, engine: string, count: number) {
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
  });
  await page.goto(`${BASE}/?engine=${engine}&n=${count}`);
  await page.waitForFunction(() => '__spike' in window, null, { timeout: BOOT_TIMEOUT_MS });
  return consoleErrors;
}

const frames = (page: Page, n = 3) =>
  page.evaluate(async (count) => {
    for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);

async function setViewport(page: Page, v: Viewport) {
  await page.evaluate((vp) => (window as unknown as SpikeWindow).__spike.handle.setViewport(vp), v);
  await frames(page);
}

const spike = <T>(page: Page, fn: (s: SpikeWindow['__spike'], arg: unknown) => T, arg?: unknown) =>
  page.evaluate(
    ([source, a]) => new Function('s', 'a', `return (${source})(s, a)`)((window as unknown as SpikeWindow).__spike, a),
    [fn.toString(), arg] as const,
  ) as Promise<T>;

async function perf(page: Page, engine: string, count: number) {
  const errors = await open(page, engine, count);
  const base = await spike(page, (s) => ({ importMs: s.importMs, mountMs: s.mountMs, heapMb: s.heapMb() }));
  const panActual = await spike(page, (s, f) => s.measurePan('actual', f as number), PAN_FRAMES);
  const panFit = await spike(page, (s, f) => s.measurePan('fit', f as number), PAN_FRAMES);
  const remote = await spike(page, (s, n) => s.measureRemote(n as number), REMOTE_SAMPLES).catch((e: Error) => e.message);
  const dom = await page.evaluate(() => document.getElementsByTagName('*').length);
  return { engine, count, ...base, domNodes: dom, panActual, panFit, remote, errors: errors.length };
}

type Outcome = boolean | string | { ok: boolean; note: string };

async function check(name: string, run: () => Promise<Outcome>) {
  try {
    const result = await run();
    if (typeof result === 'object') return { name, ...result };
    return { name, ok: result === true, note: typeof result === 'string' ? result : '' };
  } catch (e) {
    return { name, ok: false, note: (e as Error).message.split('\n')[0] };
  }
}

async function functional(page: Page, engine: string) {
  const errors = await open(page, engine, FUNCTIONAL_COUNT);
  const origin = { x: ORIGIN_OFFSET, y: ORIGIN_OFFSET, zoom: 1 };
  const header = (col: number) => ({ x: ORIGIN_OFFSET + HEADER_CENTER.x + col * 300, y: ORIGIN_OFFSET + HEADER_CENTER.y });
  const results = [];

  results.push(
    await check('휠 이동', async () => {
      await setViewport(page, origin);
      await page.mouse.move(VIEWPORT.width - 50, VIEWPORT.height - 50);
      await page.mouse.wheel(0, WHEEL_DELTA);
      await frames(page, 10);
      const v = await spike(page, (s) => s.handle.getViewport());
      return v.y !== origin.y && v.zoom === 1 ? true : `viewport ${JSON.stringify(v)}`;
    }),
  );
  results.push(
    await check('Ctrl+휠 확대', async () => {
      await setViewport(page, origin);
      await page.keyboard.down('Control');
      await page.mouse.wheel(0, -WHEEL_DELTA);
      await page.keyboard.up('Control');
      await frames(page, 10);
      const v = await spike(page, (s) => s.handle.getViewport());
      return v.zoom > 1 ? true : `zoom ${v.zoom}`;
    }),
  );
  results.push(
    await check('클릭 선택', async () => {
      await setViewport(page, origin);
      await page.mouse.click(header(0).x, header(0).y);
      await frames(page);
      const sel = await spike(page, (s) => s.handle.getSelection());
      return sel.length === 1 && sel[0] === 'c0' ? true : `selection ${sel}`;
    }),
  );
  results.push(
    await check('범위 선택(빈 곳 끌기)', async () => {
      await setViewport(page, origin);
      await page.mouse.click(40, 40);
      await page.mouse.move(60, 60);
      await page.mouse.down();
      await page.mouse.move(400, 200, { steps: 8 });
      await page.mouse.move(630, 240, { steps: 8 });
      await page.mouse.up();
      await frames(page);
      const sel = (await spike(page, (s) => s.handle.getSelection())).sort();
      return sel.join() === 'c0,c1' ? true : `selection ${sel}`;
    }),
  );
  let moved = { x: 0, writes: 0 };
  results.push(
    await check('끌어 옮기기 → Y.Doc', async () => {
      await setViewport(page, origin);
      await page.mouse.click(40, 40);
      const before = await spike(page, (s) => s.card('c0'));
      await spike(page, (s) => s.resetUpdates());
      await page.mouse.move(header(0).x, header(0).y);
      await page.mouse.down();
      await page.mouse.move(header(0).x + DRAG.dx, header(0).y + DRAG.dy, { steps: DRAG.steps });
      await page.mouse.up();
      await frames(page);
      const after = await spike(page, (s) => s.card('c0'));
      const writes = await spike(page, (s) => s.localUpdates());
      moved = { x: after!.x - before!.x, writes };
      return { ok: Math.abs(moved.x - DRAG.dx) <= DRAG_TOLERANCE_PX, note: `dx=${moved.x}, Y 쓰기 ${writes}번` };
    }),
  );
  results.push(
    await check('Y.UndoManager 되돌리기 → 화면', async () => {
      const before = await page.evaluate(() => (window as unknown as SpikeWindow).__spike.handle.cardElement('c0')!.getBoundingClientRect().left);
      await spike(page, (s) => s.undo());
      await frames(page, 5);
      const card = await spike(page, (s) => s.card('c0'));
      const after = await page.evaluate(() => (window as unknown as SpikeWindow).__spike.handle.cardElement('c0')!.getBoundingClientRect().left);
      return card!.x === 0 && after !== before ? true : `x=${card!.x}, left ${before}→${after}`;
    }),
  );
  results.push(
    await check('셀 입력 → Y.Doc', async () => {
      await setViewport(page, origin);
      const box = await page.evaluate(() => {
        const r = (window as unknown as SpikeWindow).__spike.handle.rowInput('c0', 0)!.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      await page.mouse.click(box.x, box.y);
      await page.keyboard.press('End');
      await page.keyboard.type(TYPED);
      await frames(page);
      const card = await spike(page, (s) => s.card('c0'));
      return card!.rows[0]!.endsWith(TYPED) ? true : `row0="${card!.rows[0]}"`;
    }),
  );
  results.push(
    await check('행 연결점 → 행 연결선', async () => {
      await setViewport(page, origin);
      await page.mouse.click(40, 40);
      await spike(page, (s) => s.handle.beginConnect());
      const a = await spike(page, (s) => s.handle.rowPort('c0', 0));
      const b = await spike(page, (s) => s.handle.rowPort('c2', 1));
      if (!a || !b) return 'port not found';
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
      await frames(page, 5);
      const links = await spike(page, (s) => s.links());
      const hit = links.find((l) => [l.from.card, l.to.card].sort().join() === 'c0,c2');
      if (!hit) return '선 안 생김';
      const rows = hit.from.card === 'c0' ? [hit.from.row, hit.to.row] : [hit.to.row, hit.from.row];
      return rows.join() === '0,1' ? true : `행이 틀림: c0 행${rows[0]} → c2 행${rows[1]}`;
    }),
  );
  return { engine, results, consoleErrors: errors.slice(0, 5) };
}

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error('preview server did not start');
}

const server = spawn('pnpm', ['preview'], { stdio: 'ignore' });
try {
  await waitForServer();
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
  const output: { functional: unknown[]; perf: unknown[] } = { functional: [], perf: [] };
  for (const engine of ENGINES) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    output.functional.push(await functional(page, engine));
    await page.close();
  }
  for (const count of COUNTS) {
    for (const engine of ENGINES) {
      const page = await browser.newPage({ viewport: VIEWPORT });
      const row = await perf(page, engine, count).catch((e: Error) => ({ engine, count, error: e.message.split('\n')[0] }));
      console.log(JSON.stringify(row));
      output.perf.push(row);
      await page.close();
    }
  }
  await browser.close();
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output.functional, null, 2));
} finally {
  server.kill();
}
