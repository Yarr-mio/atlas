import type * as Y from 'yjs';

const MAX_CACHED_RENDERS = 256;

export interface CachedPlanningRender {
  readonly rev: string;
  readonly anchorCount: number;
  readonly markdown: string;
}

interface LiveSlot {
  dirty: boolean;
  cached: CachedPlanningRender | null;
}

/**
 * 기획 문서 AI용 Markdown(ai-md) 렌더 캐시.
 * - DB 저장본: (documentId, contentHash) 일치 시 Y.Doc 복원 · Zod 검증 · 변환을 생략한다.
 * - 열린 Y.Doc: update 이벤트로 즉시 무효화해 실시간 편집본과 어긋나지 않는다.
 */
export class PlanningRenderCache {
  private readonly byDocId = new Map<string, CachedPlanningRender>();
  private readonly liveSlots = new WeakMap<Y.Doc, LiveSlot>();

  has(documentId: string): boolean {
    return this.byDocId.has(documentId);
  }

  get(
    documentId: string,
    expectedRev: string | null,
  ): CachedPlanningRender | null {
    if (expectedRev === null) {
      return null;
    }
    const entry = this.byDocId.get(documentId);
    if (!entry || entry.rev !== expectedRev) {
      return null;
    }
    this.byDocId.delete(documentId);
    this.byDocId.set(documentId, entry);
    return entry;
  }

  set(documentId: string, entry: CachedPlanningRender): void {
    this.byDocId.delete(documentId);
    this.byDocId.set(documentId, entry);
    if (this.byDocId.size > MAX_CACHED_RENDERS) {
      const oldest = this.byDocId.keys().next().value;
      if (oldest !== undefined) {
        this.byDocId.delete(oldest);
      }
    }
  }

  readLive(
    documentId: string,
    openDoc: Y.Doc,
    compute: () => CachedPlanningRender | null,
  ): CachedPlanningRender | null {
    let slot = this.liveSlots.get(openDoc);
    if (!slot) {
      const created: LiveSlot = { dirty: true, cached: null };
      openDoc.on('update', () => {
        created.dirty = true;
        created.cached = null;
      });
      this.liveSlots.set(openDoc, created);
      slot = created;
    }
    if (!slot.dirty && slot.cached !== null) {
      return slot.cached;
    }
    const entry = compute();
    if (entry === null) {
      return null;
    }
    slot.dirty = false;
    slot.cached = entry;
    this.set(documentId, entry);
    return entry;
  }
}
