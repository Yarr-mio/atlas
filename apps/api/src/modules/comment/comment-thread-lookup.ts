import type { CommentThread } from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { CommentContext } from '@/modules/comment/comment-scope.ts';
import {
  LIVE_THREAD,
  THREAD_SELECT,
  toCommentThread,
} from '@/modules/comment/comment-view.ts';

/** 링크로 연 댓글이 없을 때(CM-6)와 같은 문구 */
export const THREAD_NOT_FOUND = '링크의 댓글을 찾을 수 없습니다';

/** 그 문서의 살아 있는 대화 하나. 없거나 다른 문서거나 모두 지웠으면 404 */
export async function findLiveThread(
  { tenant, documentId }: CommentContext,
  threadId: string,
): Promise<CommentThread> {
  const row = await tenant.commentThread.findFirst({
    where: { id: threadId, documentId, ...LIVE_THREAD },
    select: THREAD_SELECT,
  });
  if (!row) {
    throw notFoundError(THREAD_NOT_FOUND);
  }
  return toCommentThread(row);
}
