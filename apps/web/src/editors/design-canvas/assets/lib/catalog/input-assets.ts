import {
  NO_STROKE,
  BOLD,
  MEDIUM,
  SMALL,
  label,
} from '@/editors/design-canvas/assets/lib/catalog/asset-parts';
import {
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

const textField: UiAsset = {
  id: 'text-field',
  name: '텍스트 입력칸',
  category: UiAssetCategory.Input,
  keywords: ['입력', '폼', '이메일'],
  width: 320,
  height: 72,
  parts: [
    label(
      '입력칸 이름',
      '이메일',
      { x: 0, y: 0, width: 320, height: 20 },
      { fontSize: SMALL, fontWeight: MEDIUM },
    ),
    {
      type: 'rectangle',
      name: '입력칸 상자',
      x: 0,
      y: 26,
      width: 320,
      height: 44,
      design: {
        fill: 'surface',
        strokeColor: 'border-strong',
        cornerRadius: 8,
      },
    },
    label(
      '입력칸 안내',
      '이메일을 입력하세요',
      { x: 12, y: 37, width: 296, height: 22 },
      { textColor: 'text-tertiary' },
    ),
  ],
};

const searchField: UiAsset = {
  id: 'search-field',
  name: '검색창',
  category: UiAssetCategory.Input,
  keywords: ['검색', '찾기'],
  width: 320,
  height: 44,
  parts: [
    {
      type: 'rectangle',
      name: '검색창 상자',
      x: 0,
      y: 0,
      width: 320,
      height: 44,
      design: {
        fill: 'surface-subtle',
        strokeColor: 'border',
        cornerRadius: 22,
      },
    },
    {
      type: 'ellipse',
      name: '돋보기',
      x: 16,
      y: 13,
      width: 14,
      height: 14,
      design: {
        fill: 'surface-subtle',
        strokeColor: 'text-secondary',
        strokeWidth: 2,
      },
    },
    {
      type: 'line',
      name: '돋보기 손잡이',
      x: 28,
      y: 25,
      width: 5,
      height: 5,
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 5 },
      ],
      design: { strokeColor: 'text-secondary' },
    },
    label(
      '검색 안내',
      '검색',
      { x: 42, y: 11, width: 260, height: 22 },
      { textColor: 'text-tertiary' },
    ),
  ],
};

const primaryButton: UiAsset = {
  id: 'primary-button',
  name: '기본 버튼',
  category: UiAssetCategory.Input,
  keywords: ['버튼', '저장', '확인'],
  width: 320,
  height: 48,
  parts: [
    {
      type: 'rectangle',
      name: '버튼 배경',
      x: 0,
      y: 0,
      width: 320,
      height: 48,
      design: { fill: 'accent', cornerRadius: 8, ...NO_STROKE },
    },
    label(
      '버튼 글자',
      '저장하기',
      { x: 0, y: 13, width: 320, height: 22 },
      { textAlign: 'center', textColor: 'text-inverse', fontWeight: BOLD },
    ),
  ],
};

/** 입력 에셋 */
export const INPUT_ASSETS: readonly UiAsset[] = [
  textField,
  searchField,
  primaryButton,
];
