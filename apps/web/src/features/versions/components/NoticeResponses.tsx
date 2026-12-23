import { versionName } from '@polaris/schema';
import { NoticePerson } from '@/features/versions/components/NoticePerson';
import { useVersionNotices } from '@/features/versions/hooks/use-version-notices';
import type {
  VersionItem,
  VersionNotice,
  VersionNoticeSummary,
} from '@/features/versions/lib/change-notice-contract';
import {
  noticePanelTitle,
  responseBadges,
} from '@/features/versions/lib/notice-display';
import { Badge, Skeleton } from '@/ui';

const LOAD_FAILED = '알림 응답을 불러오지 못했습니다.';
const NOTE_PREFIX = '메모 · ';

function ResponseRow({ notice }: { notice: VersionNotice }) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <NoticePerson name={notice.person.name} />
        <span className="ml-auto flex gap-2">
          {responseBadges(notice).map(({ text, tone }) => (
            <Badge key={text} tone={tone}>
              {text}
            </Badge>
          ))}
        </span>
      </div>
      {notice.scheduleImpactNote !== null && (
        <p className="pl-8 text-body-sm whitespace-pre-wrap text-text-secondary">
          {NOTE_PREFIX}
          {notice.scheduleImpactNote}
        </p>
      )}
    </li>
  );
}

function ResponseList({
  documentId,
  versionId,
  event,
}: {
  documentId: string;
  versionId: string;
  event: VersionNoticeSummary['event'];
}) {
  const { data, isError } = useVersionNotices(documentId, versionId);
  if (isError) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!data) {
    return <Skeleton className="h-6 w-full rounded-control" />;
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {data.items
        .filter((notice) => notice.event === event)
        .map((notice) => (
          <ResponseRow key={notice.person.id} notice={notice} />
        ))}
    </ul>
  );
}

/** 확인 n/m을 눌러 펼친 응답 목록(C13-2 · CD-24): 받은 사람마다 확인함 · 반영함 · 일정 영향 있음 + 메모 · 미확인 */
export function NoticeResponses({
  documentId,
  version,
  summary,
}: {
  documentId: string;
  version: VersionItem;
  summary: VersionNoticeSummary;
}) {
  const title = noticePanelTitle(summary.event, summary.total);
  return (
    <section
      aria-label={`${versionName(version.label)} ${title}`}
      className="flex flex-col gap-3 rounded-card bg-surface-subtle px-4 py-3.5"
    >
      <p className="text-caption text-text-tertiary">{title}</p>
      <ResponseList
        documentId={documentId}
        versionId={version.id}
        event={summary.event}
      />
    </section>
  );
}
