import type { PolicyTone } from '@polaris/schema';

/** 표 설정 색(POL-5) → 의미 토큰 클래스. 상태 톤을 그대로 쓴다 */
export const TONE_LABEL: Readonly<Record<PolicyTone, string>> = {
  default: '기본',
  neutral: '회색',
  info: '파랑',
  success: '초록',
  warning: '노랑',
  review: '보라',
  danger: '빨강',
};

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const TONE_TEXT: Readonly<Record<PolicyTone, string>> = {
  default: 'text-text',
  neutral: 'text-status-neutral-fg',
  info: 'text-status-info-fg',
  success: 'text-status-success-fg',
  warning: 'text-status-warning-fg',
  review: 'text-status-review-fg',
  danger: 'text-status-danger-fg',
};

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const TONE_FILL: Readonly<Record<PolicyTone, string>> = {
  default: 'bg-surface',
  neutral: 'bg-status-neutral-bg',
  info: 'bg-status-info-bg',
  success: 'bg-status-success-bg',
  warning: 'bg-status-warning-bg',
  review: 'bg-status-review-bg',
  danger: 'bg-status-danger-bg',
};

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
/** 머리글 테마: 기본은 옅은 회색 바탕 */
const TONE_HEADER: Readonly<Record<PolicyTone, string>> = {
  ...TONE_FILL,
  default: 'bg-surface-subtle',
};

/** 견본 점 색 */
export const TONE_DOT: Readonly<Record<PolicyTone, string>> = {
  default: 'bg-surface border border-border-strong',
  neutral: 'bg-status-neutral-dot',
  info: 'bg-status-info-dot',
  success: 'bg-status-success-dot',
  warning: 'bg-status-warning-dot',
  review: 'bg-status-review-dot',
  danger: 'bg-status-danger-dot',
};

const DEFAULT_TONE: PolicyTone = 'default';

/** 표 머리글 바탕 */
export function headerToneClass(tone: PolicyTone | undefined): string {
  return TONE_HEADER[tone ?? DEFAULT_TONE];
}

/** 표 카드 바탕 · 글자 */
export function cardToneClass(
  fill: PolicyTone | undefined,
  text: PolicyTone | undefined,
): string {
  return `${TONE_FILL[fill ?? DEFAULT_TONE]} ${TONE_TEXT[text ?? DEFAULT_TONE]}`;
}
