import { describe, expect, it } from 'vitest';
import {
  type LayerBox,
  layerAreas,
  layerClips,
} from '@/editors/canvas/lib/layer-clip';

const FRAME: LayerBox = {
  id: 'frame',
  x: 100,
  y: 100,
  width: 200,
  height: 300,
  clipsChildren: true,
};

describe('레이어 자르기', () => {
  it('프레임 안 노드는 프레임 가장자리에서 잘린다(위치는 부모 기준, 음수는 상자 밖 여유)', () => {
    const clips = layerClips([
      FRAME,
      { id: 'inside', parent: 'frame', x: 10, y: 10, width: 50, height: 50 },
      { id: 'right', parent: 'frame', x: 180, y: 20, width: 40, height: 10 },
      { id: 'top', parent: 'frame', x: 0, y: -30, width: 10, height: 40 },
    ]);
    expect(clips.has('frame')).toBe(false);
    expect(clips.get('inside')).toBe('inset(-10px -140px -240px -10px)');
    expect(clips.get('right')).toBe('inset(-20px 20px -270px -180px)');
    expect(clips.get('top')).toBe('inset(30px -190px -290px 0px)');
  });

  it('그룹은 자르지 않지만 그 아래 자식은 바깥 프레임 영역으로 잘린다', () => {
    const clips = layerClips([
      FRAME,
      { id: 'group', parent: 'frame', x: 150, y: 0, width: 100, height: 20 },
      { id: 'child', parent: 'group', x: 40, y: 0, width: 30, height: 20 },
    ]);
    expect(clips.get('group')).toBe('inset(0px 50px -280px -150px)');
    expect(clips.get('child')).toBe('inset(0px 20px -280px -190px)');
  });

  it('프레임 안 프레임은 두 영역이 겹친 곳으로 자른다. 최상위 노드는 자르지 않는다', () => {
    const clips = layerClips([
      FRAME,
      {
        id: 'inner',
        parent: 'frame',
        x: 150,
        y: 0,
        width: 100,
        height: 100,
        clipsChildren: true,
      },
      { id: 'deep', parent: 'inner', x: 40, y: 90, width: 100, height: 20 },
      { id: 'loose', x: -500, y: -500, width: 10, height: 10 },
    ]);
    expect(clips.get('deep')).toBe('inset(-90px 90px 10px -40px)');
    expect(clips.has('loose')).toBe(false);
  });

  it('layerAreas는 캔버스 기준 왼쪽 위와 받는 자르기 영역(겹친 조상 프레임)을 돌려준다 [PNG 내보내기]', () => {
    const areas = layerAreas([
      FRAME,
      {
        id: 'inner',
        parent: 'frame',
        x: 150,
        y: 0,
        width: 100,
        height: 100,
        clipsChildren: true,
      },
      { id: 'deep', parent: 'inner', x: 40, y: 90, width: 100, height: 20 },
    ]);
    expect(areas.get('frame')).toEqual({
      origin: { x: 100, y: 100 },
      clip: undefined,
    });
    expect(areas.get('deep')).toEqual({
      origin: { x: 290, y: 190 },
      clip: { left: 250, top: 100, right: 300, bottom: 200 },
    });
  });
});
