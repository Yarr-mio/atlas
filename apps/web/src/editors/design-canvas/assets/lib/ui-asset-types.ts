import type { ScreenNodeDesign, ScreenNodeType } from '@polaris/schema';

/** 에셋 패널 카테고리 탭(CV-3). `all`은 모든 카테고리 */
export const UiAssetCategory = {
  All: 'all',
  Navigation: 'navigation',
  Input: 'input',
  Choice: 'choice',
  Content: 'content',
  Feedback: 'feedback',
} as const;
export type UiAssetCategory =
  (typeof UiAssetCategory)[keyof typeof UiAssetCategory];

/** 탭 순서와 이름 */
export const UI_ASSET_TABS: readonly {
  readonly id: UiAssetCategory;
  readonly label: string;
}[] = [
  { id: UiAssetCategory.All, label: '전체' },
  { id: UiAssetCategory.Navigation, label: '탐색' },
  { id: UiAssetCategory.Input, label: '입력' },
  { id: UiAssetCategory.Choice, label: '선택' },
  { id: UiAssetCategory.Content, label: '콘텐츠' },
  { id: UiAssetCategory.Feedback, label: '피드백' },
];

/**
 * 에셋 색: 의미 토큰 이름(--color-* 의 * 부분). 넣을 때 지금 테마 색(#rrggbb)으로 바꿔 문서에 쓴다.
 * 비운 칸은 화면 노드의 테마 기본 모양을 따른다
 */
export type UiAssetColor =
  | 'surface'
  | 'surface-muted'
  | 'surface-subtle'
  | 'surface-inverse'
  | 'border'
  | 'border-strong'
  | 'text'
  | 'text-secondary'
  | 'text-tertiary'
  | 'text-inverse'
  | 'accent'
  | 'danger'
  | 'status-info-bg'
  | 'status-info-fg';

type ColorKey = 'fill' | 'strokeColor' | 'textColor';

export type UiAssetDesign = Omit<ScreenNodeDesign, ColorKey> &
  Partial<Record<ColorKey, UiAssetColor>>;

/** 에셋을 이루는 레이어 하나(도형 · 선 · 텍스트). 위치는 에셋 왼쪽 위 기준 */
export interface UiAssetPart {
  readonly type: Exclude<ScreenNodeType, 'frame' | 'group' | 'image'>;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly text?: string;
  /** 직선 · 화살표 · 자유선: 레이어 왼쪽 위 기준 점 */
  readonly points?: readonly { readonly x: number; readonly y: number }[];
  readonly design?: UiAssetDesign;
}

/** 에셋 하나: 넣으면 이름이 같은 그룹 아래 parts가 개별 레이어로 풀린다(AC-PE-38 취지) */
export interface UiAsset {
  readonly id: string;
  readonly name: string;
  readonly category: Exclude<UiAssetCategory, 'all'>;
  /** 이름 말고도 찾을 말 */
  readonly keywords: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly parts: readonly UiAssetPart[];
}
