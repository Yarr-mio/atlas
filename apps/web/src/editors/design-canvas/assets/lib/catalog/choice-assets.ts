import {
  NO_STROKE,
  label,
} from '@/editors/design-canvas/assets/lib/catalog/asset-parts';
import {
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

const checkbox: UiAsset = {
  id: 'checkbox',
  name: '체크박스',
  category: UiAssetCategory.Choice,
  keywords: ['체크', '동의'],
  width: 200,
  height: 24,
  parts: [
    {
      type: 'rectangle',
      name: '체크 상자',
      x: 0,
      y: 2,
      width: 20,
      height: 20,
      design: { fill: 'accent', cornerRadius: 4, ...NO_STROKE },
    },
    {
      type: 'freehand',
      name: '체크 표시',
      x: 4,
      y: 7,
      width: 12,
      height: 9,
      points: [
        { x: 0, y: 4 },
        { x: 4, y: 8 },
        { x: 12, y: 0 },
      ],
      design: { strokeColor: 'text-inverse' },
    },
    label('체크 글자', '약관에 동의합니다', {
      x: 30,
      y: 1,
      width: 170,
      height: 22,
    }),
  ],
};

const radio: UiAsset = {
  id: 'radio',
  name: '라디오 버튼',
  category: UiAssetCategory.Choice,
  keywords: ['라디오', '하나 고르기'],
  width: 200,
  height: 24,
  parts: [
    {
      type: 'ellipse',
      name: '라디오 테두리',
      x: 0,
      y: 2,
      width: 20,
      height: 20,
      design: { fill: 'surface', strokeColor: 'accent', strokeWidth: 2 },
    },
    {
      type: 'ellipse',
      name: '고른 표시',
      x: 5,
      y: 7,
      width: 10,
      height: 10,
      design: { fill: 'accent', ...NO_STROKE },
    },
    label('라디오 글자', '선택 항목', { x: 30, y: 1, width: 170, height: 22 }),
  ],
};

const toggle: UiAsset = {
  id: 'toggle',
  name: '토글 스위치',
  category: UiAssetCategory.Choice,
  keywords: ['스위치', '켜기', '끄기'],
  width: 200,
  height: 28,
  parts: [
    label('토글 글자', '알림 받기', { x: 0, y: 3, width: 140, height: 22 }),
    {
      type: 'rectangle',
      name: '토글 바탕',
      x: 156,
      y: 2,
      width: 44,
      height: 24,
      design: { fill: 'accent', cornerRadius: 12, ...NO_STROKE },
    },
    {
      type: 'ellipse',
      name: '토글 손잡이',
      x: 178,
      y: 4,
      width: 20,
      height: 20,
      design: { fill: 'surface', ...NO_STROKE },
    },
  ],
};

/** 선택 에셋 */
export const CHOICE_ASSETS: readonly UiAsset[] = [checkbox, radio, toggle];
