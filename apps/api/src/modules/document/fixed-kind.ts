import {
  DocumentVariant,
  type FixedDevDocKind,
  isFixedDevDocKind,
} from '@polaris/schema';

/** 고정 문서 종류를 정하는 document 칸 */
export const FIXED_KIND_SELECT = {
  variant: true,
  devDoc: { select: { kind: true } },
} as const;

/** 구조화 본문이면 고정 문서 종류, Markdown 본문 · 기획 문서면 null */
export function fixedKindOf(document: {
  variant: string | null;
  devDoc: { kind: string } | null;
}): FixedDevDocKind | null {
  const kind = document.devDoc?.kind;
  return document.variant === DocumentVariant.enum.structured &&
    kind !== undefined &&
    isFixedDevDocKind(kind)
    ? kind
    : null;
}
