import type { ReactNode } from 'react';

/**
 * 글 문서 한 장(C21 · C01 "Document"): 회색 바탕 가운데 폭 656 카드, 문서 머리 아래 24 띄움(W4-D1).
 * 기획 문서 틀(DocumentLayout) 안에서 글 문서 편집기가 쓴다. 캔버스 편집기는 쓰지 않는다
 */
export function DocumentSheet({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-center bg-surface-muted p-6">
      <article className="flex w-full max-w-164 flex-col gap-8 rounded-card bg-surface p-10 shadow-card">
        {children}
      </article>
    </div>
  );
}
