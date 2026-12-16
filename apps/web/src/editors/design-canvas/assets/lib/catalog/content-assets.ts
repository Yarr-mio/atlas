import {
  divider,
  NO_STROKE,
  BOLD,
  MEDIUM,
  SMALL,
  TITLE,
  label,
} from '@/editors/design-canvas/assets/lib/catalog/asset-parts';
import {
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

const card: UiAsset = {
  id: 'card',
  name: '카드',
  category: UiAssetCategory.Content,
  keywords: ['목록', '공고'],
  width: 320,
  height: 104,
  parts: [
    {
      type: 'rectangle',
      name: '카드 배경',
      x: 0,
      y: 0,
      width: 320,
      height: 104,
      design: { fill: 'surface', strokeColor: 'border', cornerRadius: 12 },
    },
    label(
      '카드 제목',
      '청년 창작 지원사업',
      { x: 16, y: 16, width: 288, height: 24 },
      { fontSize: TITLE, fontWeight: BOLD },
    ),
    label(
      '카드 설명',
      '접수 마감 6월 30일',
      { x: 16, y: 48, width: 288, height: 20 },
      { fontSize: SMALL, textColor: 'text-secondary' },
    ),
  ],
};

const listItem: UiAsset = {
  id: 'list-item',
  name: '목록 항목',
  category: UiAssetCategory.Content,
  keywords: ['리스트', '프로필'],
  width: 360,
  height: 64,
  parts: [
    {
      type: 'ellipse',
      name: '프로필 사진',
      x: 16,
      y: 12,
      width: 40,
      height: 40,
      design: { fill: 'surface-muted', ...NO_STROKE },
    },
    label(
      '항목 제목',
      '항목 제목',
      { x: 68, y: 11, width: 276, height: 22 },
      { fontWeight: MEDIUM },
    ),
    label(
      '항목 설명',
      '보조 설명',
      { x: 68, y: 33, width: 276, height: 20 },
      { fontSize: SMALL, textColor: 'text-secondary' },
    ),
    divider('구분선', { y: 63, width: 360 }),
  ],
};

/** 콘텐츠 에셋 */
export const CONTENT_ASSETS: readonly UiAsset[] = [card, listItem];
