import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import {
  type CachedPlanningRender,
  PlanningRenderCache,
} from '@/modules/document/planning-render-cache.ts';

function render(rev: string, markdown = `# ${rev}`): CachedPlanningRender {
  return { rev, anchorCount: 1, markdown };
}

describe('PlanningRenderCache', () => {
  it('documentId와 rev가 일치할 때만 캐시 적중한다', () => {
    const cache = new PlanningRenderCache();
    expect(cache.has('doc-1')).toBe(false);

    cache.set('doc-1', render('rev-1'));
    expect(cache.has('doc-1')).toBe(true);
    expect(cache.get('doc-1', 'rev-1')?.markdown).toBe('# rev-1');
    expect(cache.get('doc-1', 'rev-2')).toBeNull();
    expect(cache.get('doc-1', null)).toBeNull();
  });

  it('256건을 초과하면 가장 오래 사용하지 않은 항목부터 제거한다', () => {
    const cache = new PlanningRenderCache();
    for (let i = 0; i < 256; i += 1) {
      cache.set(`doc-${i}`, render(`rev-${i}`));
    }
    // doc-0을 최근 사용으로 갱신하면 doc-1이 가장 오래된 항목이 된다
    expect(cache.get('doc-0', 'rev-0')).not.toBeNull();

    cache.set('doc-256', render('rev-256'));
    expect(cache.has('doc-0')).toBe(true);
    expect(cache.has('doc-1')).toBe(false);
    expect(cache.has('doc-256')).toBe(true);
  });

  it('열린 Y.Doc은 변경 이벤트가 없을 때 캐시를 재사용하고 update 즉시 무효화한다', () => {
    const cache = new PlanningRenderCache();
    const doc = new Y.Doc();
    let version = 1;
    const compute = vi.fn(() => render(`rev-${version}`));

    expect(cache.readLive('doc-live', doc, compute)?.rev).toBe('rev-1');
    expect(cache.readLive('doc-live', doc, compute)?.rev).toBe('rev-1');
    expect(compute).toHaveBeenCalledTimes(1);

    version = 2;
    doc.transact(() => {
      doc.getMap('meta').set('title', 'updated');
    });
    expect(cache.readLive('doc-live', doc, compute)?.rev).toBe('rev-2');
    expect(compute).toHaveBeenCalledTimes(2);
    expect(cache.get('doc-live', 'rev-2')?.rev).toBe('rev-2');
    doc.destroy();
  });

  it('readLive에서 compute가 null을 돌려주면 빈 내용을 캐시하지 않고 null을 반환한다', () => {
    const cache = new PlanningRenderCache();
    const doc = new Y.Doc();
    const compute = vi.fn(() => null);

    expect(cache.readLive('doc-invalid', doc, compute)).toBeNull();
    expect(cache.has('doc-invalid')).toBe(false);
    expect(compute).toHaveBeenCalledTimes(1);
    doc.destroy();
  });
});
