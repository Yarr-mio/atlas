import {
  BODY_VARIANTS,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';

/** 문서 주소의 검색 값: 위키링크 `[[문서#제목]]`으로 열 때 고를 버전 · 보일 제목(D-5) */
export interface DevDocSearch {
  variant?: BodyVariant;
  heading?: string;
}

const VARIANT_KEY = 'variant';
const HEADING_KEY = 'heading';

function isBodyVariant(value: unknown): value is BodyVariant {
  return BODY_VARIANTS.some((variant) => variant === value);
}

export function parseDevDocSearch(
  search: Record<string, unknown>,
): DevDocSearch {
  const variant = search[VARIANT_KEY];
  const heading = search[HEADING_KEY];
  return {
    ...(isBodyVariant(variant) ? { variant } : {}),
    ...(typeof heading === 'string' && heading !== '' ? { heading } : {}),
  };
}
