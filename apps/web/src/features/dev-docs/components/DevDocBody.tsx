import type { DevDocHead } from '@polaris/schema';
import { DevDocVersion } from '@/features/dev-docs/components/DevDocVersion';
import type { BodyVariantState } from '@/features/dev-docs/hooks/use-body-variant';
import { useWikilinkSource } from '@/features/dev-docs/hooks/use-wikilink-source';
import { useVersionComments } from '@/features/dev-docs/hooks/use-version-comments';
import type { DevDocSearch } from '@/features/dev-docs/lib/doc-search';
import { MISSING_VARIANT_COPY } from '@/features/dev-docs/lib/variant';

export interface DevDocBodyProps {
  ws: string;
  projectKey: string;
  /** 본문 편집기는 head.documents.human · agent(document id)로 연다 */
  head: DevDocHead;
  /** 위키링크 `[[문서#제목]]`으로 열었을 때의 버전 · 제목 */
  search?: DevDocSearch;
  /** 보고 있는 버전(머리의 밑줄 탭이 고른다) */
  body: BodyVariantState;
}

/** 문서 본문: 회색 바탕 위 흰 카드(D01) 안에 고른 버전의 Markdown 편집기(이 파일은 지연 로딩 묶음에만 들어간다). 버전 탭은 머리에 있다(D1) */
export function DevDocBody({
  ws,
  projectKey,
  head,
  search = {},
  body,
}: DevDocBodyProps) {
  const { variant } = body;
  const documentId = head.documents[variant];
  const wikilinks = useWikilinkSource({ ws, projectKey, head, variant });
  const comments = useVersionComments(head);
  return (
    <section
      aria-label="본문"
      className="flex min-h-0 flex-1 flex-col bg-surface-subtle px-6 py-6"
    >
      <div className="flex flex-col gap-4 rounded-card border border-border-subtle bg-surface px-8 py-6">
        {documentId ? (
          <DevDocVersion
            key={documentId}
            documentId={documentId}
            variant={variant}
            category={head.category}
            wikilinks={wikilinks}
            heading={search.heading}
            onHeadingMissing={body.onHeadingMissing}
            comments={comments}
          />
        ) : (
          <p className="text-body-sm text-text-tertiary">
            {MISSING_VARIANT_COPY[variant]}
          </p>
        )}
      </div>
    </section>
  );
}
