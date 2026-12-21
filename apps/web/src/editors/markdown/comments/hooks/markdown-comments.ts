import { createContext, useContext } from 'react';
import type { TextRangeRef } from '@/editors/markdown/comments/lib/text-range';

/** 본문에 강조할 미해결 대화 하나(지운 글의 대화는 빠진다) */
export interface TextCommentMark {
  threadId: string;
  range: TextRangeRef;
}

/** 편집기에서 지금 고른 글과 그 위 가장 가까운 H2(대상 이름에 쓴다) */
export interface TextSelection {
  range: TextRangeRef;
  heading: string | null;
}

/**
 * 문서 댓글 기능(features/comments)이 Markdown 편집기에 주는 것(W11-07 I01).
 * 편집기는 범위를 강조하고, 강조를 누르면 그 대화를 열고, 고른 글을 알린다
 */
export interface MarkdownCommentsValue {
  marks: readonly TextCommentMark[];
  /** 패널에서 고른 대화. 없으면 null */
  focus: string | null;
  open: (threadId: string) => void;
  select: (selection: TextSelection | null) => void;
}

const MarkdownCommentsContext = createContext<MarkdownCommentsValue | null>(
  null,
);

export const MarkdownCommentsProvider = MarkdownCommentsContext.Provider;

/** 댓글 기능 밖(편집기 단독 테스트 등)이면 null */
export function useMarkdownComments(): MarkdownCommentsValue | null {
  return useContext(MarkdownCommentsContext);
}
