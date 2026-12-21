import type { ReactNode } from 'react';

export interface DocumentSheetProps {
  children: ReactNode;
  /** 바탕 · 카드를 덮는 층(댓글 집중 모드 가림막, CM-4a) */
  overlay?: ReactNode;
}

/**
 * 글 문서 한 장(C21 · C01 "Document"): 회색 바탕 가운데 폭 656 카드, 문서 머리 아래 24 띄움(W4-D1).
 * 기획 문서 틀(DocumentLayout) 안에서 글 문서 편집기가 쓴다. 캔버스 편집기는 쓰지 않는다
 */
export function DocumentSheet({ children, overlay }: DocumentSheetProps) {
  return (
    <div className="relative flex justify-center bg-surface-muted p-6">
      {overlay}
      <article className="flex w-full max-w-164 flex-col gap-8 rounded-card bg-surface p-10 shadow-card">
        {children}
      </article>
    </div>
  );
}
