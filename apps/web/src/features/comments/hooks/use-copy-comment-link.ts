import { PlanningKind } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import {
  type CommentLinkPage,
  commentLinkUrl,
} from '@/features/comments/lib/comment-link';
import { useExpiringState } from '@/shared/use-expiring-state';

const COPIED_NOTICE_MS = 2000;

/** `댓글 링크 복사`(CM-4 · CM-6): 그 대화의 주소(기획 문서 · 개발 문서)를 클립보드에 넣고 잠깐 알린다 */
export function useCopyCommentLink(ref: CommentDocRef) {
  const { kind, devDocId } = useParams({ strict: false });
  const [copied, setCopied] = useExpiringState<true>(COPIED_NOTICE_MS);
  const planning = PlanningKind.safeParse(kind);
  const page: CommentLinkPage | null = planning.success
    ? { kind: planning.data }
    : devDocId
      ? { devDocId }
      : null;
  return {
    copied: copied === true,
    copy: (threadId: string) => {
      if (!page) {
        return;
      }
      const url = commentLinkUrl(window.location.origin, {
        ws: ref.ws,
        projectKey: ref.projectKey,
        page,
        threadId,
      });
      void navigator.clipboard.writeText(url).then(() => setCopied(true));
    },
  };
}
