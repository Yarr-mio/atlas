import { FlowFont, FlowStrokeStyle, FlowTextAlign } from '@polaris/schema';
import type { SelectOption } from '@/ui';

/** 고르지 않음(기본 모양) */
export const DEFAULT_OPTION = '';
const DEFAULT: SelectOption<typeof DEFAULT_OPTION> = {
  value: DEFAULT_OPTION,
  label: '기본',
};

const FONT_LABEL: Readonly<Record<FlowFont, string>> = {
  system: '시스템 기본',
  gowun_dodum: '고운돋움',
  gowun_batang: '고운바탕',
  bm_jua: '배민 주아',
  gaegu: '개구',
  inter: 'Inter',
  playfair_display: 'Playfair Display',
  ibm_plex_mono: 'IBM Plex Mono',
};

const ALIGN_LABEL: Readonly<Record<FlowTextAlign, string>> = {
  left: '왼쪽',
  center: '가운데',
  right: '오른쪽',
};

const STROKE_LABEL: Readonly<Record<FlowStrokeStyle, string>> = {
  solid: '실선',
  dashed: '파선',
  dotted: '점선',
};

const FONT_WEIGHT_STEP = 100;
const FONT_WEIGHT_STEPS = 9;
// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const FONT_WEIGHTS = Array.from({ length: FONT_WEIGHT_STEPS }, (_, index) =>
  String((index + 1) * FONT_WEIGHT_STEP),
);

function withDefault<T extends string>(
  labels: Readonly<Record<T, string>>,
): SelectOption<T | typeof DEFAULT_OPTION>[] {
  return [
    DEFAULT,
    ...Object.entries<string>(labels).map(([value, label]) => ({
      value: value as T,
      label,
    })),
  ];
}

export const FONT_OPTIONS = withDefault(FONT_LABEL);
export const ALIGN_OPTIONS = withDefault(ALIGN_LABEL);
export const STROKE_OPTIONS = withDefault(STROKE_LABEL);
export const WEIGHT_OPTIONS = withDefault(
  Object.fromEntries(FONT_WEIGHTS.map((weight) => [weight, weight])),
);

/** Select 값 → 문서 값. 기본이면 null(칸 지우기) */
export function optionValue<T extends string>(
  value: T | typeof DEFAULT_OPTION,
): T | null {
  return value === DEFAULT_OPTION ? null : value;
}
