import { describe, expect, it } from 'vitest';
import { assetPanelSpan } from '@/editors/design-canvas/assets/lib/panel-place';

const WIDTH = 320;
const MARGIN = 16;

describe('assetPanelSpan', () => {
  it('캔버스가 넉넉하면 단추 오른쪽 끝에 맞춘다', () => {
    expect(
      assetPanelSpan(
        { left: 1100, right: 1200 },
        { left: 256, right: 1216 },
        WIDTH,
        MARGIN,
      ),
    ).toEqual({ left: -220, width: 320 });
  });

  it('왼쪽이 캔버스 밖으로 나가면 캔버스 왼쪽 + 여백에 붙인다', () => {
    expect(
      assetPanelSpan(
        { left: 670, right: 770 },
        { left: 496, right: 920 },
        WIDTH,
        MARGIN,
      ),
    ).toEqual({ left: -158, width: 320 });
  });

  it('캔버스가 창보다 좁으면 폭을 줄인다', () => {
    expect(
      assetPanelSpan(
        { left: 600, right: 700 },
        { left: 496, right: 716 },
        WIDTH,
        MARGIN,
      ),
    ).toEqual({ left: -88, width: 188 });
  });
});
