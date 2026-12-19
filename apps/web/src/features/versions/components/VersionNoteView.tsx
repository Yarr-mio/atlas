import type { VersionItem } from '@polaris/schema';
import { versionTime } from '@/features/versions/lib/version-time';

const NO_NOTE = '변경 노트 없음';
const FIRST_SUFFIX = ' · 첫 버전';
const EMPTY_FIELD = '—';

function NoteLine({ name, text }: { name: string; text: string | null }) {
  return (
    <p className="flex gap-4 text-body-sm">
      <span className="w-6 shrink-0 text-text-tertiary">{name}</span>
      <span className="whitespace-pre-wrap text-text">
        {text ?? EMPTY_FIELD}
      </span>
    </p>
  );
}

/** 버전 행의 변경 노트(무엇 · 왜)와 고친 기록 "수정됨 · 누가 · 언제"(CD-26) */
export function VersionNoteView({
  version,
  first,
}: {
  version: VersionItem;
  first: boolean;
}) {
  const empty = version.changeSummary === null && version.changeReason === null;
  return (
    <div className="flex flex-col gap-1 pl-6">
      {empty ? (
        <p className="text-body-sm text-text-tertiary">
          {NO_NOTE}
          {first && FIRST_SUFFIX}
        </p>
      ) : (
        <>
          <NoteLine name="무엇" text={version.changeSummary} />
          <NoteLine name="왜" text={version.changeReason} />
        </>
      )}
      {version.noteEditedBy && version.noteEditedAt && (
        <p className="text-caption text-text-tertiary">
          수정됨 · {version.noteEditedBy.name} ·{' '}
          {versionTime(version.noteEditedAt)}
        </p>
      )}
    </div>
  );
}
