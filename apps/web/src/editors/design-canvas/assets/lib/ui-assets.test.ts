import { ScreenClip } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { uiAssetClip } from '@/editors/design-canvas/assets/lib/asset-clip';
import { filterUiAssets } from '@/editors/design-canvas/assets/lib/asset-filter';
import {
  UI_ASSET_TABS,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';
import { UI_ASSETS } from '@/editors/design-canvas/assets/lib/ui-assets';

const HEX = '#123456';
const BUTTON_NAME = '기본 버튼';
const names = (category: UiAssetCategory, query: string) =>
  filterUiAssets(UI_ASSETS, category, query).map((asset) => asset.name);

describe('UI 에셋 정적 목록 (CV-3 · CV+4)', () => {
  it('카테고리마다 에셋이 있고 id가 겹치지 않는다', () => {
    for (const tab of UI_ASSET_TABS) {
      expect(names(tab.id, '').length).toBeGreaterThan(0);
    }
    expect(new Set(UI_ASSETS.map((asset) => asset.id)).size).toBe(
      UI_ASSETS.length,
    );
  });

  it('검색은 띄어쓰기 · 대소문자를 무시하고 이름 · 찾을 말에서 찾고, 탭 안에서만 찾는다', () => {
    expect(names(UiAssetCategory.All, '저장 알림')).toEqual([
      '저장 알림 (토스트)',
    ]);
    expect(names(UiAssetCategory.All, '저장알림')).toEqual([
      '저장 알림 (토스트)',
    ]);
    expect(names(UiAssetCategory.All, '모달')).toEqual(['확인 대화상자']);
    expect(names(UiAssetCategory.Navigation, '토스트')).toEqual([]);
  });

  it('모든 에셋은 붙여넣기 클립으로 맞고, 그룹 하나 아래 레이어가 풀리며 색 토큰은 문서 색으로 바뀐다', () => {
    for (const asset of UI_ASSETS) {
      const clip = ScreenClip.parse(
        uiAssetClip(asset, { x: 10, y: 20 }, () => HEX),
      );
      const [root, ...parts] = clip.nodes;
      expect(root).toMatchObject({
        type: 'group',
        parent: null,
        name: asset.name,
        x: 10,
        y: 20,
      });
      expect(parts).toHaveLength(asset.parts.length);
      expect(parts.every((part) => part.parent === root!.id)).toBe(true);
      for (const part of parts) {
        expect(part.x + part.width).toBeLessThanOrEqual(asset.width);
        expect(part.y + part.height).toBeLessThanOrEqual(asset.height);
      }
    }
    const button = UI_ASSETS.find((asset) => asset.name === BUTTON_NAME)!;
    const [, background] = uiAssetClip(button, { x: 0, y: 0 }, () => HEX).nodes;
    expect(background!.design.fill).toBe(HEX);
  });
});
