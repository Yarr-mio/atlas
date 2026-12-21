import type { DevDocHead } from '@polaris/schema';
import { useCallback, useState } from 'react';
import { DevDocVariantToggle } from '@/features/dev-docs/components/DevDocVariantToggle';
import { DevDocVersion } from '@/features/dev-docs/components/DevDocVersion';
import { useWikilinkSource } from '@/features/dev-docs/hooks/use-wikilink-source';
import type { DevDocSearch } from '@/features/dev-docs/lib/doc-search';
import {
  type BodyVariant,
  DEFAULT_BODY_VARIANT,
  MISSING_VARIANT_COPY,
  otherVariant,
} from '@/features/dev-docs/lib/variant';

export interface DevDocBodyProps {
  ws: string;
  projectKey: string;
  /** 본문 편집기는 head.documents.human · agent(document id)로 연다 */
  head: DevDocHead;
  /** 위키링크 `[[문서#제목]]`으로 열었을 때의 버전 · 제목 */
  search?: DevDocSearch;
}

/** 문서 본문: [사람용 | AI용] 토글 + 그 버전의 Markdown 편집기(이 파일은 지연 로딩 묶음에만 들어간다) */
export function DevDocBody({
  ws,
  projectKey,
  head,
  search = {},
}: DevDocBodyProps) {
  const [variant, setVariant] = useState<BodyVariant>(
    search.variant ?? DEFAULT_BODY_VARIANT,
  );
  const [lookedElsewhere, setLookedElsewhere] = useState(false);
  const documentId = head.documents[variant];
  const wikilinks = useWikilinkSource({ ws, projectKey, head, variant });
  const other = otherVariant(variant);
  const hasOther = head.documents[other] !== null;
  const onHeadingMissing = useCallback(() => {
    if (hasOther && !lookedElsewhere) {
      setLookedElsewhere(true);
      setVariant(other);
    }
  }, [hasOther, lookedElsewhere, other]);
  return (
    <section
      aria-label="본문"
      className="flex min-h-0 flex-1 flex-col gap-4 px-8 py-6"
    >
      <DevDocVariantToggle value={variant} onChange={setVariant} />
      {documentId ? (
        <DevDocVersion
          key={documentId}
          documentId={documentId}
          variant={variant}
          category={head.category}
          wikilinks={wikilinks}
          heading={search.heading}
          onHeadingMissing={onHeadingMissing}
        />
      ) : (
        <p className="text-body-sm text-text-tertiary">
          {MISSING_VARIANT_COPY[variant]}
        </p>
      )}
    </section>
  );
}
