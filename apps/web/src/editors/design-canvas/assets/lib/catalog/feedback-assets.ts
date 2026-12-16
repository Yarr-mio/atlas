import {
  NO_STROKE,
  BOLD,
  CAPTION,
  HEADING,
  label,
} from '@/editors/design-canvas/assets/lib/catalog/asset-parts';
import {
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

const toast: UiAsset = {
  id: 'toast',
  name: '저장 알림 (토스트)',
  category: UiAssetCategory.Feedback,
  keywords: ['토스트', '알림', '스낵바'],
  width: 320,
  height: 48,
  parts: [
    {
      type: 'rectangle',
      name: '알림 배경',
      x: 0,
      y: 0,
      width: 320,
      height: 48,
      design: { fill: 'surface-inverse', cornerRadius: 8, ...NO_STROKE },
    },
    label(
      '알림 글자',
      '저장했습니다',
      { x: 16, y: 13, width: 288, height: 22 },
      { textColor: 'text-inverse' },
    ),
  ],
};

const dialog: UiAsset = {
  id: 'dialog',
  name: '확인 대화상자',
  category: UiAssetCategory.Feedback,
  keywords: ['모달', '팝업', '삭제 확인'],
  width: 300,
  height: 180,
  parts: [
    {
      type: 'rectangle',
      name: '대화상자 배경',
      x: 0,
      y: 0,
      width: 300,
      height: 180,
      design: { fill: 'surface', strokeColor: 'border', cornerRadius: 16 },
    },
    label(
      '대화상자 제목',
      '삭제할까요?',
      { x: 24, y: 24, width: 252, height: 26 },
      { fontSize: HEADING, fontWeight: BOLD },
    ),
    label(
      '대화상자 내용',
      '삭제한 항목은 휴지통에서 되살릴 수 있습니다.',
      { x: 24, y: 60, width: 252, height: 44 },
      { textColor: 'text-secondary' },
    ),
    {
      type: 'rectangle',
      name: '취소 버튼',
      x: 24,
      y: 120,
      width: 120,
      height: 40,
      design: {
        fill: 'surface',
        strokeColor: 'border-strong',
        cornerRadius: 8,
      },
    },
    label(
      '취소 글자',
      '취소',
      { x: 24, y: 129, width: 120, height: 22 },
      { textAlign: 'center' },
    ),
    {
      type: 'rectangle',
      name: '삭제 버튼',
      x: 156,
      y: 120,
      width: 120,
      height: 40,
      design: { fill: 'danger', cornerRadius: 8, ...NO_STROKE },
    },
    label(
      '삭제 글자',
      '삭제',
      { x: 156, y: 129, width: 120, height: 22 },
      { textAlign: 'center', textColor: 'text-inverse', fontWeight: BOLD },
    ),
  ],
};

const badge: UiAsset = {
  id: 'badge',
  name: '배지',
  category: UiAssetCategory.Feedback,
  keywords: ['라벨', '상태', '새 글'],
  width: 56,
  height: 24,
  parts: [
    {
      type: 'rectangle',
      name: '배지 배경',
      x: 0,
      y: 0,
      width: 56,
      height: 24,
      design: { fill: 'status-info-bg', cornerRadius: 12, ...NO_STROKE },
    },
    label(
      '배지 글자',
      '새 글',
      { x: 0, y: 3, width: 56, height: 18 },
      {
        textAlign: 'center',
        textColor: 'status-info-fg',
        fontSize: CAPTION,
        fontWeight: BOLD,
      },
    ),
  ],
};

/** 피드백 에셋 */
export const FEEDBACK_ASSETS: readonly UiAsset[] = [toast, dialog, badge];
