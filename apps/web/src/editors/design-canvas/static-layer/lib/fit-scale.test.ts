import { describe, expect, it } from 'vitest';
import { fitScale } from '@/editors/design-canvas/static-layer/lib/fit-scale';

/** 미리보기 무대 여백 */
const STAGE_PADDING = 48;
const PAD = STAGE_PADDING * 2;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
/** 1280×800 창에서 위쪽 바를 뺀 무대 */
const LAPTOP_STAGE = { width: 1280, height: 743 };
const TALL_STAGE = { width: 1280, height: 2000 };
const TINY = { width: 10, height: 10 };
const FLAT = { width: 0, height: 100 };
const SQUARE = { width: 100, height: 100 };

describe('정적 그림 배율', () => {
  it('무대 안에 들어가면 원래 크기', () => {
    expect(fitScale(PHONE, TALL_STAGE, STAGE_PADDING)).toBe(1);
  });

  it('넘치면 가로 · 세로 중 더 줄여야 하는 쪽에 맞춘다', () => {
    expect(fitScale(PHONE, LAPTOP_STAGE, STAGE_PADDING)).toBeCloseTo(
      (LAPTOP_STAGE.height - PAD) / PHONE.height,
    );
    expect(fitScale(DESKTOP, TALL_STAGE, STAGE_PADDING)).toBeCloseTo(
      (TALL_STAGE.width - PAD) / DESKTOP.width,
    );
  });

  it('크기 0인 프레임은 원래 크기, 무대가 여백보다 작으면 0', () => {
    expect(fitScale(FLAT, TINY, STAGE_PADDING)).toBe(1);
    expect(fitScale(SQUARE, TINY, STAGE_PADDING)).toBe(0);
  });

  it('여백 0을 넘기면 상자에 꼭 맞춘다(스토리보드 작은 그림)', () => {
    expect(fitScale(PHONE, { width: 260, height: 240 }, 0)).toBeCloseTo(
      240 / PHONE.height,
    );
  });
});
