import { useQuery } from '@tanstack/react-query';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import {
  ChangeNoticeEvent,
  type NoticeRecipientsQuery,
} from '@/features/versions/lib/change-notice-contract';
import { wsKeys } from '@/shared/query/keys';

/** 알림 받을 사람 미리 보기(CD-25). 키가 버전 키 아래라 저장 · 태그 SSE로 함께 다시 읽는다 */
export function useNoticeRecipients(
  documentId: string,
  query: NoticeRecipientsQuery,
) {
  const ref = useDocumentRef(documentId);
  const versionId =
    query.event === ChangeNoticeEvent.enum.restore ? query.versionId : null;
  return useQuery({
    queryKey: [
      ...wsKeys.versions(ref.ws, documentId),
      'notice-recipients',
      query.event,
      versionId,
    ],
    queryFn: () => versionApi.noticeRecipients(ref, query),
  });
}
