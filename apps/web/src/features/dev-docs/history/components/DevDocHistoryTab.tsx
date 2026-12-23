import type { DevDocHistoryActor, DevDocHistoryEntry } from '@polaris/schema';
import { Bot } from 'lucide-react';
import { useDevDocHistory } from '@/features/dev-docs/history/hooks/use-dev-doc-history';
import {
  CHANGE_LABEL,
  CHANGE_TONE,
  historyDays,
  savedAt,
  sectionLabel,
} from '@/features/dev-docs/history/lib/history-days';
import { ItemChangeRow } from '@/features/dev-docs/history/components/ItemChangeRow';
import { DOCUMENT_VARIANT_LABEL } from '@/features/dev-docs/lib/variant';
import { Avatar, Badge, Skeleton } from '@/ui';

const EMPTY_TEXT = '아직 저장된 변경이 없습니다.';
const FAILED_TEXT = '이력을 불러오지 못했습니다.';
const NO_AUTHOR = '작성자 없음';
const SKELETON_ROWS = 3;

export interface DevDocHistoryTabProps {
  ws: string;
  projectKey: string;
  devDocId: string;
}

function Actor({ actor }: { actor: DevDocHistoryActor }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Avatar aria-hidden name={actor.name} size={20} />
      <span className="truncate text-body-sm font-medium text-text">
        {actor.name}
      </span>
      {actor.via !== null && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-muted px-1.5 text-caption text-text-secondary [&_svg]:size-3.5">
          <Bot aria-hidden />
          {actor.via}
        </span>
      )}
    </span>
  );
}

/** 저장 묶음 하나: 누가 · via · 시각 → 고정 문서는 바뀐 항목, 글은 바뀐 절(본문 · 절 이름 · 추가 · 변경 · 삭제) */
function SaveCard({ entry }: { entry: DevDocHistoryEntry }) {
  const time = savedAt(entry.at);
  return (
    <li
      aria-label={`저장 ${time}`}
      className="flex flex-col gap-1.5 rounded-card border border-border-subtle px-3 py-2.5"
    >
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
          {entry.actors.length === 0 ? (
            <span className="text-body-sm text-text-tertiary">{NO_AUTHOR}</span>
          ) : (
            entry.actors.map((actor) => (
              <Actor key={actor.userId} actor={actor} />
            ))
          )}
        </div>
        <time dateTime={entry.at} className="text-caption text-text-tertiary">
          {time}
        </time>
      </div>
      <ul className="flex flex-col gap-1">
        {entry.items.map((change) => (
          <ItemChangeRow key={change.itemKey} change={change} />
        ))}
        {entry.sections.map((section, index) => (
          <li
            key={`${section.title}-${index}`}
            className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-2 text-body-sm"
          >
            <span className="text-text-tertiary">
              {DOCUMENT_VARIANT_LABEL[entry.variant]}
            </span>
            <span className="truncate text-text-accent">
              {sectionLabel(section.title)}
            </span>
            <Badge tone={CHANGE_TONE[section.kind]}>
              {CHANGE_LABEL[section.kind]}
            </Badge>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** 오른쪽 패널 이력 탭(D-12 · D02): 날짜 → 저장 묶음 → 바뀐 절. 버전 · 복원은 없다 */
export function DevDocHistoryTab({
  ws,
  projectKey,
  devDocId,
}: DevDocHistoryTabProps) {
  const { data, isError } = useDevDocHistory(ws, projectKey, devDocId);
  if (isError) {
    return (
      <p role="alert" className="px-4 py-6 text-body-sm text-text-danger">
        {FAILED_TEXT}
      </p>
    );
  }
  if (!data) {
    return (
      <div aria-busy className="flex flex-col gap-3 px-4 py-4">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (data.items.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-body-sm text-text-tertiary">
        {EMPTY_TEXT}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      {historyDays(data.items, new Date()).map((day) => (
        <section
          key={day.key}
          aria-label={day.label}
          className="flex flex-col gap-2"
        >
          <h3 className="text-caption font-medium text-text-tertiary">
            {day.label}
          </h3>
          <ul className="flex flex-col gap-3">
            {day.entries.map((entry) => (
              <SaveCard key={entry.id} entry={entry} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
