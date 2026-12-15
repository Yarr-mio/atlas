import {
  SCREEN_CLIP_FORMAT,
  type ScreenClip,
  type ScreenClipNode,
  ScreenNodeDesign,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  clipAssetIds,
  needsAssetCopy,
  sourcedClip,
  withCopiedAssets,
} from '@/editors/design-canvas/commands/lib/clip-assets';

const SOURCE = { ws: 'acme', projectKey: 'ATLAS' };
const TARGET = { ws: 'acme', projectKey: 'ORBIT' };
const ASSET_A = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const ASSET_B = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a6c';
const COPY_A = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a7d';

function node(id: string, asset?: string): ScreenClipNode {
  return {
    id,
    parent: null,
    type: asset ? 'image' : 'rectangle',
    name: id,
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    design: ScreenNodeDesign.parse({}),
    ...(asset ? { asset } : {}),
  };
}

const clipOf = (...nodes: ScreenClipNode[]): ScreenClip => ({
  format: SCREEN_CLIP_FORMAT,
  nodes,
});

describe('클립 이미지 파일 (W06 결정 9)', () => {
  it('같은 파일은 한 번만 모은다', () => {
    expect(
      clipAssetIds(clipOf(node('a', ASSET_A), node('b', ASSET_A), node('r'))),
    ).toEqual([ASSET_A]);
  });

  it('출처가 다른 프로젝트이거나 모르면 복사하고, 같은 프로젝트 · 이미지 없음 · 붙일 곳 없음은 하지 않는다', () => {
    const images = clipOf(node('a', ASSET_A));
    expect(needsAssetCopy(sourcedClip(images, SOURCE), TARGET)).toBe(true);
    expect(needsAssetCopy(images, TARGET)).toBe(true);
    expect(needsAssetCopy(sourcedClip(images, TARGET), TARGET)).toBe(false);
    expect(needsAssetCopy(sourcedClip(clipOf(node('r')), SOURCE), TARGET)).toBe(
      false,
    );
    expect(needsAssetCopy(sourcedClip(images, SOURCE), undefined)).toBe(false);
  });

  it('복사본 id로 바꾸고, 복사하지 못한 이미지 노드는 빼고 센다', () => {
    const ready = withCopiedAssets(
      clipOf(node('a', ASSET_A), node('b', ASSET_B), node('r')),
      { [ASSET_A]: COPY_A },
    );
    expect(ready.dropped).toBe(1);
    expect(ready.clip?.nodes.map((each) => [each.id, each.asset])).toEqual([
      ['a', COPY_A],
      ['r', undefined],
    ]);
    expect(withCopiedAssets(clipOf(node('a', ASSET_A)), {})).toEqual({
      clip: null,
      dropped: 1,
    });
  });
});
