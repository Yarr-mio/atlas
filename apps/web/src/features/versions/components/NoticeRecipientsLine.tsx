import { useId } from 'react';
import { NoticePerson } from '@/features/versions/components/NoticePerson';
import { useNoticeRecipients } from '@/features/versions/hooks/use-notice-recipients';
import type { NoticeRecipientsQuery } from '@/features/versions/lib/change-notice-contract';
import { Badge, Skeleton } from '@/ui';

const TITLE = '알림 받을 사람';
const NOBODY = '알림 받을 사람 없음';
const LOAD_FAILED = '알림 받을 사람을 불러오지 못했습니다.';

function Recipients({
  documentId,
  query,
}: {
  documentId: string;
  query: NoticeRecipientsQuery;
}) {
  const { data, isError } = useNoticeRecipients(documentId, query);
  if (isError) {
    return (
      <p role="status" className="text-body-sm text-text-secondary">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!data) {
    return <Skeleton className="h-6 w-40 rounded-control" />;
  }
  if (data.people.length === 0) {
    return <Badge className="self-start">{NOBODY}</Badge>;
  }
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-2">
      {data.people.map(({ id, name }) => (
        <li key={id}>
          <NoticePerson name={name} />
        </li>
      ))}
    </ul>
  );
}

/**
 * "알림 받을 사람" 줄(CD-25): 새 버전 창(C13-1 · C13-3)과 복원 확인 창(C15-3).
 * 보여 주기만 한다. 불러오지 못해도 태그 · 복원을 막지 않는다
 */
export function NoticeRecipientsLine(props: {
  documentId: string;
  query: NoticeRecipientsQuery;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className="text-body-sm font-medium text-text">
        {TITLE}
      </h3>
      <Recipients {...props} />
    </section>
  );
}
