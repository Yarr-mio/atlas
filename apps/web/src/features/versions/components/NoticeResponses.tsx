import {
  type VersionItem,
  versionName,
  type VersionNotice,
  type VersionNoticeSummary,
} from '@polaris/schema';
import { NoticePerson } from '@/features/versions/components/NoticePerson';
import { useVersionNotices } from '@/features/versions/hooks/use-version-notices';
import {
  noticeItemNames,
  noticePanelTitle,
  responseBadges,
} from '@/features/versions/lib/notice-display';
import { Badge, Skeleton } from '@/ui';

const LOAD_FAILED = '알림 응답을 불러오지 못했습니다.';
const NOTE_PREFIX = '메모 · ';

function ResponseRow({ notice }: { notice: VersionNotice }) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <NoticePerson name={notice.person.name} />
        <span className="min-w-0 flex-1 text-caption text-text-tertiary">
          {noticeItemNames(notice.items)}
        </span>
        <span className="flex shrink-0 gap-2">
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

/** 확인 n/m을 눌러 펼친 응답 목록(C13-2 · CD-24): 받은 사람마다 받은 항목 · 확인함 · 반영함 · 일정 영향 있음 + 메모 · 미확인 */
export function NoticeResponses({
  documentId,
  version,
  summary,
}: {
  documentId: string;
  version: VersionItem;
  summary: VersionNoticeSummary;
}) {
  const { data, isError } = useVersionNotices(documentId, version.id);
  const notices = data?.items.filter(({ event }) => event === summary.event);
  const title = noticePanelTitle(summary.event, summary.total);
  const names = noticeItemNames(notices?.flatMap(({ items }) => items) ?? []);
  return (
    <section
      aria-label={`${versionName(version.label)} ${title}`}
      className="flex flex-col gap-3 rounded-card bg-surface-subtle px-4 py-3.5"
    >
      <p className="text-caption text-text-tertiary">
        {names === '' ? title : `${title} · ${names}`}
      </p>
      {isError ? (
        <p role="alert" className="text-body-sm text-text-danger">
          {LOAD_FAILED}
        </p>
      ) : notices ? (
        <ul className="flex flex-col gap-2.5">
          {notices.map((notice) => (
            <ResponseRow key={notice.person.id} notice={notice} />
          ))}
        </ul>
      ) : (
        <Skeleton className="h-6 w-full rounded-control" />
      )}
    </section>
  );
}
