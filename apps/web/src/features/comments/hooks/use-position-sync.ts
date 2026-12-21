import { type CommentThread, CommentTargetType } from '@polaris/schema';
import { useCallback, useEffect, useRef } from 'react';
import type * as Y from 'yjs';
import { movedBlockPosition } from '@/editors/blocks/comments';
import { movedTextRange } from '@/editors/markdown/comments';
import {
  type CommentDocRef,
  commentApi,
} from '@/features/comments/api/comment-api';
import { useDocSelector } from '@/shared/collab';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** base64에는 탭 · 줄바꿈이 없어 (대화, 새 위치) 묶음의 구분자로 쓴다 */
const FIELD = '\t';
const LINE = '\n';

/** 대화의 새 위치(블록은 끝이 없다). 그대로 · 지웠음 · 모름이면 null */
function movedOf(doc: Y.Doc, target: CommentThread['target']): string[] | null {
  if (target.type === CommentTargetType.Block) {
    const moved = movedBlockPosition(doc, target.position);
    return moved ? [moved] : null;
  }
  if (target.type === CommentTargetType.Text) {
    const moved = movedTextRange(doc, target);
    return moved ? [moved.position, moved.end] : null;
  }
  return null;
}

/** 가리키던 항목이 바뀐 대화마다 `대화 id\t새 위치[\t끝]` 줄. 같으면 같은 글이라 다시 그리지 않는다 */
function movedLines(doc: Y.Doc, threads: readonly CommentThread[]): string {
  return threads
    .flatMap(({ id, target }) => {
      const moved = movedOf(doc, target);
      return moved ? [[id, ...moved].join(FIELD)] : [];
    })
    .join(LINE);
}

/**
 * 블록 종류를 바꾸거나 ⌘Z로 되살려 가리키던 블록 · 글이 바뀐 대화의 위치를 서버에 한 번 다시 저장한다
 * (CM-7, W10 결정 3 · W11-07). 새로 읽은 문서는 옛 항목을 따라갈 수 없어서다. 같은 (대화, 위치)는 다시 보내지 않고,
 * 실패해도 이 화면은 따라간 블록에 그대로 그린다(다음에 같은 변경이 오면 다시 보낸다)
 */
export function usePositionSync(
  doc: Y.Doc,
  docRef: CommentDocRef,
  threads: readonly CommentThread[],
): void {
  const invalidate = useInvalidate();
  const sent = useRef(new Set<string>());
  const select = useCallback(
    (current: Y.Doc) => movedLines(current, threads),
    [threads],
  );
  const lines = useDocSelector(doc, select);

  useEffect(() => {
    for (const line of lines ? lines.split(LINE) : []) {
      const [threadId = '', position = '', end] = line.split(FIELD);
      if (sent.current.has(line)) {
        continue;
      }
      sent.current.add(line);
      commentApi
        .moveBlock(docRef, threadId, position, end)
        .then(() => invalidate(wsKeys.comments(docRef.ws, docRef.documentId)))
        .catch(() => sent.current.delete(line));
    }
  }, [lines, docRef, invalidate]);
}
