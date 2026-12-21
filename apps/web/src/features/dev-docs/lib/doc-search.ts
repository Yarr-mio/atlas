import {
  BODY_VARIANTS,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';

/**
 * 문서 주소의 검색 값: 위키링크 `[[문서#제목]]`으로 열 때 고를 버전 · 보일 제목(D-5),
 * 댓글 링크 · 받은함 멘션의 대화(`?thread=`, CM-6 · W11-07)
 */
export interface DevDocSearch {
  variant?: BodyVariant;
  heading?: string;
  thread?: string;
}

const VARIANT_KEY = 'variant';
const HEADING_KEY = 'heading';
const THREAD_KEY = 'thread';

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function isBodyVariant(value: unknown): value is BodyVariant {
  return BODY_VARIANTS.some((variant) => variant === value);
}

export function parseDevDocSearch(
  search: Record<string, unknown>,
): DevDocSearch {
  const variant = search[VARIANT_KEY];
  const heading = textOf(search[HEADING_KEY]);
  const thread = textOf(search[THREAD_KEY]);
  return {
    ...(isBodyVariant(variant) ? { variant } : {}),
    ...(heading ? { heading } : {}),
    ...(thread ? { thread } : {}),
  };
}
