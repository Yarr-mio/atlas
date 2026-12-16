import { afterAll, beforeAll } from 'vitest';
import { page } from 'vitest/browser';

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

/** describe 안에서 부른다: 그 묶음 동안 창 크기를 size로 두고, 끝나면 원래 크기로 돌린다 */
export function useViewport(size: ViewportSize): void {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(size.width, size.height));
  afterAll(() => page.viewport(original.width, original.height));
}
