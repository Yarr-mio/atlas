import { describe, expect, it } from 'vitest';
import {
  applyCopyPreview,
  copyPreviewId,
} from '@/editors/design-canvas/selection/lib/preview';
import { NODES } from '@/editors/design-canvas/selection/lib/test-nodes';

const MOVED = { x: 80, y: 60 };

describe('복제 끌기 미리보기 (결정 10)', () => {
  it('원본은 그대로 두고, 옮긴 칸을 덮은 복사본과 그 하위 레이어를 맨 뒤에 더한다', () => {
    const shown = applyCopyPreview(NODES, new Map([['G', MOVED]]));

    expect(shown.slice(0, NODES.length)).toEqual(NODES);
    expect(shown.slice(NODES.length)).toEqual([
      expect.objectContaining({
        id: copyPreviewId('G'),
        parent: 'F',
        ...MOVED,
      }),
      expect.objectContaining({
        id: copyPreviewId('R'),
        parent: copyPreviewId('G'),
        x: 10,
        y: 10,
      }),
    ]);
  });

  it('미리보기가 없으면 노드 배열 그대로', () => {
    expect(applyCopyPreview(NODES, new Map())).toBe(NODES);
  });
});
