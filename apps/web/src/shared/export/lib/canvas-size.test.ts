import { describe, expect, it } from 'vitest';
import { canvasScale } from '@/shared/export/lib/canvas-size';

const WANTED = 2;

describe('캔버스 배율', () => {
  it('작은 그림은 원하는 배율 그대로', () => {
    expect(canvasScale(800, 600, WANTED)).toBe(WANTED);
  });

  it('긴 변이 한도를 넘으면 한 변 16384px 안으로 줄인다', () => {
    const scale = canvasScale(20_000, 100, WANTED);
    expect(20_000 * scale).toBeLessThanOrEqual(16_384);
  });

  it('넓이가 한도를 넘으면 넓이 안으로 줄인다', () => {
    const scale = canvasScale(10_000, 10_000, WANTED);
    expect(10_000 * scale * 10_000 * scale).toBeLessThanOrEqual(67_108_864);
  });
});
