import { CHOICE_ASSETS } from '@/editors/design-canvas/assets/lib/catalog/choice-assets';
import { CONTENT_ASSETS } from '@/editors/design-canvas/assets/lib/catalog/content-assets';
import { FEEDBACK_ASSETS } from '@/editors/design-canvas/assets/lib/catalog/feedback-assets';
import { INPUT_ASSETS } from '@/editors/design-canvas/assets/lib/catalog/input-assets';
import { NAVIGATION_ASSETS } from '@/editors/design-canvas/assets/lib/catalog/navigation-assets';
import type { UiAsset } from '@/editors/design-canvas/assets/lib/ui-asset-types';

/**
 * UI 에셋 정적 목록(W07-03, 카테고리마다 몇 개, 탭 순서대로). 서버 · 팀 에셋은 만들지 않는다.
 * 크기 · 자리는 모바일 화면(390px 폭)에 맞춘 레이어 기본값이다. 넣은 뒤 하나씩 고친다
 */
export const UI_ASSETS: readonly UiAsset[] = [
  ...NAVIGATION_ASSETS,
  ...INPUT_ASSETS,
  ...CHOICE_ASSETS,
  ...CONTENT_ASSETS,
  ...FEEDBACK_ASSETS,
];
