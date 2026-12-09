import type * as Y from 'yjs';
import type { EngineHandle } from '@/engine';
import { readCard, moveCard } from '@/ydoc';

const PAN_STEP_PX = 6;
const REMOTE_MOVE_PX = 10;
const REMOTE_TIMEOUT_MS = 2000;
const PERCENTILE_95 = 0.95;
const BYTES_PER_MB = 1024 * 1024;
const SETTLE_FRAMES = 3;

export const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

async function settle() {
  for (let i = 0; i < SETTLE_FRAMES; i++) await nextFrame();
}

function summarize(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = sorted.reduce((sum, v) => sum + v, 0) / Math.max(sorted.length, 1);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * PERCENTILE_95))] ?? 0;
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return { mean: round(mean), p95: round(p95), median: round(median) };
}

const round = (v: number) => Math.round(v * 10) / 10;

export async function measurePan(handle: EngineHandle, mode: 'actual' | 'fit', frames: number) {
  if (mode === 'fit') handle.fitAll();
  else handle.setViewport({ x: 0, y: 0, zoom: 1 });
  await settle();
  const start = handle.getViewport();
  const deltas: number[] = [];
  let last = await nextFrame();
  for (let i = 1; i <= frames; i++) {
    handle.setViewport({ ...start, x: start.x - i * PAN_STEP_PX });
    const now = await nextFrame();
    deltas.push(now - last);
    last = now;
  }
  return { zoom: round(start.zoom * 100) / 100, frameMs: summarize(deltas) };
}

function waitForMove(element: Element, before: number) {
  return new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error('remote move not rendered'));
    }, REMOTE_TIMEOUT_MS);
    const observer = new MutationObserver(() => {
      if (element.getBoundingClientRect().left === before) return;
      observer.disconnect();
      clearTimeout(timer);
      resolve(performance.now());
    });
    observer.observe(document.body, { attributes: true, subtree: true, childList: true });
  });
}

export async function measureRemote(handle: EngineHandle, peer: Y.Doc, cardId: string, samples: number) {
  handle.setViewport({ x: 0, y: 0, zoom: 1 });
  await settle();
  const latencies: number[] = [];
  for (let i = 0; i < samples; i++) {
    const element = handle.cardElement(cardId);
    const card = readCard(peer, cardId);
    if (!element || !card) throw new Error('card not visible');
    const rendered = waitForMove(element, element.getBoundingClientRect().left);
    const t0 = performance.now();
    moveCard(peer, cardId, card.x + REMOTE_MOVE_PX * (i % 2 === 0 ? 1 : -1), card.y);
    latencies.push((await rendered) - t0);
    await settle();
  }
  return summarize(latencies);
}

type MemoryPerformance = Performance & { memory?: { usedJSHeapSize: number } };

export function heapMb() {
  const memory = (performance as MemoryPerformance).memory;
  return memory ? round(memory.usedJSHeapSize / BYTES_PER_MB) : null;
}
