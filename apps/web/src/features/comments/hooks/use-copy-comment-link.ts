import { PlanningKind } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { commentLinkUrl } from '@/features/comments/lib/comment-link';
import { useExpiringState } from '@/shared/use-expiring-state';

const COPIED_NOTICE_MS = 2000;

/** `댓글 링크 복사`(CM-4 · CM-6): 그 대화의 주소를 클립보드에 넣고 잠깐 알린다 */
export function useCopyCommentLink(ref: CommentDocRef) {
  const { kind } = useParams({ strict: false });
  const [copied, setCopied] = useExpiringState<true>(COPIED_NOTICE_MS);
  const parsed = PlanningKind.safeParse(kind);
  return {
    copied: copied === true,
    copy: (threadId: string) => {
      if (!parsed.success) {
        return;
      }
      const url = commentLinkUrl(window.location.origin, {
        ws: ref.ws,
        projectKey: ref.projectKey,
        kind: parsed.data,
        threadId,
      });
      void navigator.clipboard.writeText(url).then(() => setCopied(true));
    },
  };
}
