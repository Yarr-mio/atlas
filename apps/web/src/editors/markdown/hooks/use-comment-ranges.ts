import type { Extension } from '@codemirror/state';
import { useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { useMarkdownComments } from '@/editors/markdown/comments';
import {
  commentRanges,
  createCommentStore,
} from '@/editors/markdown/lib/comment-ranges';

/** 본문 댓글 강조 확장(W11-07). 댓글 상태는 저장소로 넘겨 화면을 다시 만들지 않는다 */
export function useCommentRanges(doc: Y.Doc, text: Y.Text): Extension {
  const comments = useMarkdownComments();
  const [store] = useState(() => createCommentStore({ doc, comments }));
  useEffect(() => store.set({ doc, comments }), [store, doc, comments]);
  return useMemo(() => commentRanges(text, store), [text, store]);
}
