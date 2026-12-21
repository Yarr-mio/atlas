import type { DevDocHead } from '@polaris/schema';
import { useState } from 'react';
import { DevDocVariantToggle } from '@/features/dev-docs/components/DevDocVariantToggle';
import { DevDocVersion } from '@/features/dev-docs/components/DevDocVersion';
import {
  type BodyVariant,
  DEFAULT_BODY_VARIANT,
  MISSING_VARIANT_COPY,
} from '@/features/dev-docs/lib/variant';

export interface DevDocBodyProps {
  /** 본문 편집기는 head.documents.human · agent(document id)로 연다 */
  head: DevDocHead;
  /** 오른쪽 패널 `댓글` 탭 자리(본문 댓글이 그 안에 그린다, W11-07) */
  commentsHost: HTMLElement | null;
  onRevealComments: () => void;
}

/** 문서 본문: [사람용 | AI용] 토글(공통 자유 문서는 없음) + 그 버전의 Markdown 편집기(이 파일은 지연 로딩 묶음에만 들어간다) */
export function DevDocBody({
  head,
  commentsHost,
  onRevealComments,
}: DevDocBodyProps) {
  const [picked, setPicked] = useState<BodyVariant>(DEFAULT_BODY_VARIANT);
  /** 공통 자유 문서는 사람용 · AI용 구분 없는 본문 하나(공통 문서 5절): 토글 없이 사람용 칸만 연다 */
  const single = head.branch === null;
  const variant = single ? DEFAULT_BODY_VARIANT : picked;
  const documentId = head.documents[variant];
  return (
    <section
      aria-label="본문"
      className="flex min-h-0 flex-1 flex-col gap-4 px-8 py-6"
    >
      {!single && <DevDocVariantToggle value={variant} onChange={setPicked} />}
      {documentId ? (
        <DevDocVersion
          key={documentId}
          documentId={documentId}
          variant={variant}
          category={head.category}
          comments={{
            title: head.title,
            host: commentsHost,
            onReveal: onRevealComments,
          }}
        />
      ) : (
        <p className="text-body-sm text-text-tertiary">
          {MISSING_VARIANT_COPY[variant]}
        </p>
      )}
    </section>
  );
}
