import { type CommentThread, CommentTargetType } from '@polaris/schema';
import { useCallback, useEffect, useRef } from 'react';
import type * as Y from 'yjs';
import { movedBlockPosition } from '@/editors/blocks/comments';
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

/** 블록 항목이 바뀐 대화마다 `대화 id\t새 위치` 줄. 같으면 같은 글이라 다시 그리지 않는다 */
function movedLines(doc: Y.Doc, threads: readonly CommentThread[]): string {
  return threads
    .flatMap(({ id, target }) => {
      const moved =
        target.type === CommentTargetType.Block
          ? movedBlockPosition(doc, target.position)
          : null;
      return moved ? [`${id}${FIELD}${moved}`] : [];
    })
    .join(LINE);
}

/**
 * 블록 종류를 바꾸거나 ⌘Z로 되살려 블록 항목이 바뀐 대화의 위치를 서버에 한 번 다시 저장한다(CM-7, W10 결정 3).
 * 새로 읽은 문서는 옛 블록을 따라갈 수 없어서다. 같은 (대화, 위치)는 다시 보내지 않고,
 * 실패해도 이 화면은 따라간 블록에 그대로 그린다(다음에 같은 변경이 오면 다시 보낸다)
 */
export function useBlockPositionSync(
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
      const [threadId = '', position = ''] = line.split(FIELD);
      if (sent.current.has(line)) {
        continue;
      }
      sent.current.add(line);
      commentApi
        .moveBlock(docRef, threadId, position)
        .then(() => invalidate(wsKeys.comments(docRef.ws, docRef.documentId)))
        .catch(() => sent.current.delete(line));
    }
  }, [lines, docRef, invalidate]);
}
