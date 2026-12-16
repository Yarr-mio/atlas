import {
  divider,
  NO_STROKE,
  BOLD,
  CAPTION,
  TITLE,
  label,
} from '@/editors/design-canvas/assets/lib/catalog/asset-parts';
import {
  type UiAsset,
  UiAssetCategory,
  type UiAssetPart,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';
import { HALF } from '@/shared/geometry';

const appBar: UiAsset = {
  id: 'app-bar',
  name: '상단 앱 바',
  category: UiAssetCategory.Navigation,
  keywords: ['헤더', '뒤로 가기', '제목'],
  width: 360,
  height: 56,
  parts: [
    {
      type: 'rectangle',
      name: '앱 바 배경',
      x: 0,
      y: 0,
      width: 360,
      height: 56,
      design: { fill: 'surface', strokeColor: 'border' },
    },
    {
      type: 'freehand',
      name: '뒤로 가기',
      x: 16,
      y: 18,
      width: 10,
      height: 20,
      points: [
        { x: 10, y: 0 },
        { x: 0, y: 10 },
        { x: 10, y: 20 },
      ],
    },
    label(
      '화면 제목',
      '화면 제목',
      { x: 44, y: 16, width: 240, height: 24 },
      { fontSize: TITLE, fontWeight: BOLD },
    ),
  ],
};

const TAB_WIDTH = 120;
const tabBar: UiAsset = {
  id: 'tab-bar',
  name: '탭',
  category: UiAssetCategory.Navigation,
  keywords: ['탭 바', '메뉴'],
  width: 360,
  height: 44,
  parts: [
    ...['전체', '진행 중', '마감'].map((text, index) =>
      label(
        `탭 ${text}`,
        text,
        { x: TAB_WIDTH * index, y: 11, width: TAB_WIDTH, height: 22 },
        index === 0
          ? { textAlign: 'center', fontWeight: BOLD }
          : { textAlign: 'center', textColor: 'text-tertiary' },
      ),
    ),
    divider('탭 아래 선', { y: 43, width: 360 }),
    {
      type: 'rectangle',
      name: '고른 탭 표시',
      x: 0,
      y: 41,
      width: TAB_WIDTH,
      height: 3,
      design: { fill: 'text', ...NO_STROKE },
    },
  ],
};

const NAV_ITEM_WIDTH = 90;
const NAV_ICON_SIZE = 24;
/** 메뉴 칸 가운데에 아이콘을 둔다 */
const NAV_ICON_INSET = (NAV_ITEM_WIDTH - NAV_ICON_SIZE) / HALF;
const bottomNav: UiAsset = {
  id: 'bottom-nav',
  name: '하단 내비게이션',
  category: UiAssetCategory.Navigation,
  keywords: ['탭 바', '하단 메뉴'],
  width: 360,
  height: 64,
  parts: [
    {
      type: 'rectangle',
      name: '내비게이션 배경',
      x: 0,
      y: 0,
      width: 360,
      height: 64,
      design: { fill: 'surface', strokeColor: 'border' },
    },
    ...['홈', '검색', '저장', '내 정보'].flatMap(
      (text, index): UiAssetPart[] => [
        {
          type: 'ellipse',
          name: `${text} 아이콘`,
          x: NAV_ITEM_WIDTH * index + NAV_ICON_INSET,
          y: 10,
          width: NAV_ICON_SIZE,
          height: NAV_ICON_SIZE,
          design: {
            fill: index === 0 ? 'text' : 'surface-muted',
            ...NO_STROKE,
          },
        },
        label(
          `${text} 메뉴`,
          text,
          {
            x: NAV_ITEM_WIDTH * index,
            y: 38,
            width: NAV_ITEM_WIDTH,
            height: 18,
          },
          { textAlign: 'center', fontSize: CAPTION },
        ),
      ],
    ),
  ],
};

/** 탐색 에셋 */
export const NAVIGATION_ASSETS: readonly UiAsset[] = [
  appBar,
  tabBar,
  bottomNav,
];
