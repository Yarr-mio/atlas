import { useHeadingReveal } from '@/features/dev-docs/hooks/use-heading-reveal';
import { useWikilinkSource } from '@/features/dev-docs/hooks/use-wikilink-source';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';
import { DEFAULT_BODY_VARIANT } from '@/features/dev-docs/lib/variant';

/** 고정 문서의 글(아키텍처 설명 · 실행 절차)에 필요한 것: 위키링크 대상과 `[[문서#제목]]`으로 연 자리 */
export function useDocText({
  ws,
  projectKey,
  head,
  doc,
  heading,
}: FixedDocEditorProps) {
  const wikilinks = useWikilinkSource({
    ws,
    projectKey,
    head,
    variant: DEFAULT_BODY_VARIANT,
  });
  const revealAt = useHeadingReveal({
    doc,
    loaded: true,
    heading,
    onMissing: undefined,
  });
  return { wikilinks, revealAt };
}
