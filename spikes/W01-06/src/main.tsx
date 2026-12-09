import { createRoot } from 'react-dom/client';
import * as Y from 'yjs';
import type { EngineHandle, EngineModule } from '@/engine';
import { heapMb, measurePan, measureRemote, nextFrame } from '@/harness';
import { connectPeer, LOCAL_ORIGIN, readCard, readLinks, seedDoc, trackedTypes } from '@/ydoc';
import '@/styles.css';

const DEFAULT_COUNT = 100;
const engines: Record<string, () => Promise<EngineModule>> = {
  xyflow: () => import('@/engines/xyflow'),
  tldraw: () => import('@/engines/tldraw'),
  custom: () => import('@/engines/custom/index'),
};

const params = new URLSearchParams(location.search);
const engine = params.get('engine') ?? 'custom';
const count = Number(params.get('n') ?? DEFAULT_COUNT);

const doc = new Y.Doc();
seedDoc(doc, count);
const peer = connectPeer(doc);
const undo = new Y.UndoManager(trackedTypes(doc), { trackedOrigins: new Set([LOCAL_ORIGIN]) });
let localUpdates = 0;
doc.on('update', (_u: Uint8Array, origin: unknown) => {
  if (origin === LOCAL_ORIGIN) localUpdates++;
});

async function boot() {
  const load = engines[engine];
  if (!load) throw new Error(`unknown engine ${engine}`);
  const t0 = performance.now();
  const { default: Engine } = await load();
  const tImported = performance.now();
  const handle = await new Promise<EngineHandle>((resolve) => {
    createRoot(document.getElementById('root')!).render(<Engine doc={doc} onReady={resolve} />);
  });
  while (!handle.cardElement('c0')) await nextFrame();
  await nextFrame();
  const tReady = performance.now();
  undo.clear();
  Object.assign(window, {
    __spike: {
      engine,
      count,
      handle,
      importMs: Math.round(tImported - t0),
      mountMs: Math.round(tReady - tImported),
      heapMb,
      measurePan: (mode: 'actual' | 'fit', frames: number) => measurePan(handle, mode, frames),
      measureRemote: (samples: number) => measureRemote(handle, peer, 'c0', samples),
      card: (id: string) => readCard(doc, id),
      links: () => readLinks(doc),
      undo: () => undo.undo(),
      resetUpdates: () => (localUpdates = 0),
      localUpdates: () => localUpdates,
    },
  });
}

void boot();
