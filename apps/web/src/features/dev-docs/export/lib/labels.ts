import {
  BODY_VARIANT_LABEL,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';

/** 문서 머리 `⋯` 메뉴의 내보내기 항목 이름(D-11 · D1) */
export function exportItemLabel(variant: BodyVariant): string {
  return `${BODY_VARIANT_LABEL[variant]} .md 내려받기`;
}
