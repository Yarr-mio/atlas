import { createContext, type ReactNode, useContext } from 'react';

/** 블록에 단 대화 하나(해결 포함) */
export interface BlockCommentMark {
  threadId: string;
  /** Yjs 상대 위치(base64) */
  position: string;
  open: boolean;
}

/** 표 행(요구사항 행)에 단 대화 하나 */
export interface RowCommentMark {
  threadId: string;
  /** 행 item id */
  itemKey: string;
  open: boolean;
}

/** 댓글 창을 여는 블록: 그 위치와 그 블록에 묶인 대화 */
export interface BlockCommentSpot {
  position: string;
  threadIds: readonly string[];
}

/**
 * 문서 댓글 기능(features/comments)이 편집기에 주는 것(CM-1 · 4 · 4a).
 * 편집기는 여백 아이콘 · 미해결 개수 버튼을 그리고, 창(panel)은 열린 블록 · 표 행 옆에 그린다
 */
export interface BlockCommentsValue {
  marks: readonly BlockCommentMark[];
  /** 창이 열린 블록. 없으면 null */
  focus: BlockCommentSpot | null;
  open: (spot: BlockCommentSpot) => void;
  rowMarks: readonly RowCommentMark[];
  /** 창이 열린 표 행. 없으면 null */
  focusRow: string | null;
  openRow: (itemKey: string) => void;
  /** 창 닫기(가림막을 누르거나 Esc) */
  close: () => void;
  panel: ReactNode;
}

const BlockCommentsContext = createContext<BlockCommentsValue | null>(null);

export const BlockCommentsProvider = BlockCommentsContext.Provider;

/** 댓글을 쓰지 않는 문서(정책 셀 등)면 null */
export function useBlockComments(): BlockCommentsValue | null {
  return useContext(BlockCommentsContext);
}
