import {
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

const SPACES = /\s+/g;

/** 띄어쓰기 · 대소문자를 무시하고 견준다("저장알림"도 "저장 알림"을 찾는다) */
const normalize = (text: string) => text.replace(SPACES, '').toLowerCase();

/** 탭 카테고리 안에서 이름 · 찾을 말에 검색어가 든 에셋(검색어가 비면 탭 전체), 목록 순서대로 */
export function filterUiAssets(
  assets: readonly UiAsset[],
  category: UiAssetCategory,
  query: string,
): UiAsset[] {
  const needle = normalize(query);
  return assets.filter(
    (asset) =>
      (category === UiAssetCategory.All || asset.category === category) &&
      [asset.name, ...asset.keywords].some((text) =>
        normalize(text).includes(needle),
      ),
  );
}
