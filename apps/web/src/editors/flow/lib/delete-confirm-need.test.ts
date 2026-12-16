import { describe, expect, it } from 'vitest';
import { hasAttachedEdges } from '@/editors/flow/lib/delete-confirm-need';

const edges = [
  { id: 'e1', from: 'start', to: 'action' },
  { id: 'e2', from: 'action', to: 'end' },
];

describe('선택 삭제 확인 창 판단(FL-11)', () => {
  it('고른 단계가 연결선의 출발이거나 도착이면 묻는다', () => {
    expect(hasAttachedEdges(new Set(['start']), edges)).toBe(true);
    expect(hasAttachedEdges(new Set(['end']), edges)).toBe(true);
  });

  it('홀로 있는 단계만 고르면 묻지 않는다', () => {
    expect(hasAttachedEdges(new Set(['alone']), edges)).toBe(false);
  });

  it('연결선만 고르면 묻지 않는다', () => {
    expect(hasAttachedEdges(new Set(['e1', 'e2']), edges)).toBe(false);
  });

  it('홀로 있는 단계와 붙은 연결선이 있는 단계를 함께 고르면 묻는다', () => {
    expect(hasAttachedEdges(new Set(['alone', 'action']), edges)).toBe(true);
  });

  it('연결선이 하나도 없으면 묻지 않는다', () => {
    expect(hasAttachedEdges(new Set(['start']), [])).toBe(false);
  });
});
