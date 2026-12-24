import type { DevDocHistoryActor, DevDocHistoryEntry } from '@polaris/schema';
import { Bot, RotateCcw } from 'lucide-react';
import {
  useDevDocHistory,
  useRevertDevDocChange,
} from '@/features/dev-docs/history/hooks/use-dev-doc-history';
import {
  CHANGE_LABEL,
  CHANGE_TONE,
  historyDays,
  savedAt,
  sectionLabel,
} from '@/features/dev-docs/history/lib/history-days';
import { ItemChangeRow } from '@/features/dev-docs/history/components/ItemChangeRow';
import { DOCUMENT_VARIANT_LABEL } from '@/features/dev-docs/lib/variant';
import { Avatar, Badge, Button, Skeleton } from '@/ui';

const EMPTY_TEXT = '아직 저장된 변경이 없습니다.';
const FAILED_TEXT = '이력을 불러오지 못했습니다.';
const REVERT_FAILED_TEXT =
  '되돌리지 못했습니다. 이후에 수정된 구간일 수 있습니다.';
const REVERT_LABEL = '되돌리기';
const REVERTED_LABEL = '되돌림';
const NO_AUTHOR = '작성자 없음';
const SKELETON_ROWS = 3;

export interface DevDocHistoryTabProps {
  ws: string;
  projectKey: string;
  devDocId: string;
}

interface SaveCardProps {
  entry: DevDocHistoryEntry;
  reverting: boolean;
  onRevert: (changeId: string) => void;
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

function RevertAction({ entry, reverting, onRevert }: SaveCardProps) {
  if (!entry.revertible && entry.revertedAt === null) {
    return null;
  }
  return (
    <div className="flex justify-end pt-0.5">
      {entry.revertedAt !== null ? (
        <Badge tone="neutral">{REVERTED_LABEL}</Badge>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={reverting}
          onClick={() => onRevert(entry.id)}
        >
          <RotateCcw aria-hidden className="size-3.5" />
          {REVERT_LABEL}
        </Button>
      )}
    </div>
  );
}

function SaveCard({ entry, reverting, onRevert }: SaveCardProps) {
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
      <RevertAction entry={entry} reverting={reverting} onRevert={onRevert} />
    </li>
  );
}

function HistorySkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-3 px-4 py-4">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}

/** 오른쪽 패널 이력 탭(D-12 · D02): 날짜 → 저장 묶음 → 바뀐 절 · 에이전트 변경 되돌리기 */
export function DevDocHistoryTab({
  ws,
  projectKey,
  devDocId,
}: DevDocHistoryTabProps) {
  const { data, isError } = useDevDocHistory(ws, projectKey, devDocId);
  const revert = useRevertDevDocChange(ws, projectKey, devDocId);
  if (isError) {
    return (
      <p role="alert" className="px-4 py-6 text-body-sm text-text-danger">
        {FAILED_TEXT}
      </p>
    );
  }
  if (!data) {
    return <HistorySkeleton />;
  }
  if (data.items.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-body-sm text-text-tertiary">
        {EMPTY_TEXT}
      </p>
    );
  }
  const revertingId = revert.isPending ? revert.variables : null;
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      {revert.isError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {REVERT_FAILED_TEXT}
        </p>
      )}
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
              <SaveCard
                key={entry.id}
                entry={entry}
                reverting={revertingId === entry.id}
                onRevert={(changeId) => revert.mutate(changeId)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
