import type { QaCase } from '@polaris/schema';
import { lazy, Suspense, useRef, type RefObject } from 'react';
import { useQaCaseBySeq } from '@/features/qa/hooks/use-qa-case';
import { QaCaseDetailLayout } from '@/features/qa/components/QaCaseDetailLayout';
import {
  QA_DETAIL_TAB_DEFAULT,
  QA_DETAIL_TAB_LABEL,
  QA_DETAIL_TABS,
  type QaDetailPanel,
  type QaDetailTab,
} from '@/features/qa/lib/detail-search';
import {
  assigneeLabel,
  dueOnLabel,
  QA_SCALE_LABEL,
  QA_STATUS_LABEL,
  QA_STATUS_TONE,
} from '@/features/qa/lib/labels';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Avatar, Badge, cx, Skeleton } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NOT_FOUND = 'QA 건을 찾을 수 없습니다';
const LOAD_FAILED = 'QA 건을 불러오지 못했습니다.';
const PENDING = '준비 중';
const LOADING_LABEL = 'QA 건을 불러오는 중';
const META_SEP = ' · ';
const TC_LOADING = 'TC를 불러오는 중';

/** 테스트 케이스 탭을 열 때 받는 TC 화면 */
const QaTcTab = lazy(async () => ({
  default: (await import('@/features/qa/components/QaTcTab')).QaTcTab,
}));

export interface QaCaseDetailPageProps {
  ws: string;
  projectKey: string;
  seq: number;
  tab: QaDetailTab;
  panel: QaDetailPanel | null;
  onTabChange: (tab: QaDetailTab) => void;
  onPanelChange: (panel: QaDetailPanel | null) => void;
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

function DetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label={LOADING_LABEL}
      className="flex flex-col gap-3 px-8 py-6"
    >
      <Skeleton className="h-8 w-80 rounded-card" />
      <Skeleton className="h-5 w-64 rounded-card" />
      <Skeleton className="h-10 w-full rounded-card" />
    </div>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

function metaParts(item: QaCase): string[] {
  const parts = [
    `규모 ${QA_SCALE_LABEL[item.scale]}`,
    item.assignees.length > 0 ? `담당 ${assigneeLabel(item.assignees)}` : '',
    item.dueOn === null ? '' : `마감 ${dueOnLabel(item.dueOn)}`,
    item.refs.length > 0 ? `브랜치 ${item.refs.join(', ')}` : '',
    item.build === null || item.build === '' ? '' : `빌드 ${item.build}`,
  ];
  return parts.filter((part) => part !== '');
}

function DetailHeader({ item }: { item: QaCase }) {
  const meta = metaParts(item);
  return (
    <header className="flex flex-col gap-3 border-b border-border-subtle bg-surface px-8 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 text-h1 font-semibold text-text">
          {item.key} {item.name}
        </h1>
        <Badge tone={QA_STATUS_TONE[item.status]} dot>
          {QA_STATUS_LABEL[item.status]}
        </Badge>
      </div>
      {meta.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-caption text-text-secondary">
          {item.assignees[0] && (
            <Avatar aria-hidden name={item.assignees[0].name} size={20} />
          )}
          {meta.join(META_SEP)}
        </p>
      )}
    </header>
  );
}

function DetailTabs({
  current,
  onChange,
}: {
  current: QaDetailTab;
  onChange: (tab: QaDetailTab) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="QA 건 보기"
      className="flex gap-6 border-b border-border-subtle bg-surface px-8"
    >
      {QA_DETAIL_TABS.map((tab) => {
        const selected = tab === current;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab)}
            className={cx(
              'border-b-2 px-2.5 pt-3 pb-2.5 text-body',
              selected
                ? 'border-border-accent font-medium text-text-accent'
                : 'border-transparent text-text-secondary hover:text-text',
              FOCUS_RING,
            )}
          >
            {QA_DETAIL_TAB_LABEL[tab]}
          </button>
        );
      })}
    </div>
  );
}

function DetailBody({
  item,
  tab,
  panel,
  onTabChange,
  onPanelChange,
  ws,
  projectKey,
  projectId,
  undoScope,
}: {
  item: QaCase;
  tab: QaDetailTab;
  panel: QaDetailPanel | null;
  onTabChange: (tab: QaDetailTab) => void;
  onPanelChange: (panel: QaDetailPanel | null) => void;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  undoScope: RefObject<HTMLDivElement | null>;
}) {
  const cases = tab === QA_DETAIL_TAB_DEFAULT;
  return (
    <QaCaseDetailLayout undoScope={undoScope}>
      <div className="flex min-h-full flex-col bg-surface-subtle">
        <DetailHeader item={item} />
        <DetailTabs current={tab} onChange={onTabChange} />
        <section
          role="tabpanel"
          aria-label={QA_DETAIL_TAB_LABEL[tab]}
          className={cases ? 'px-8 py-5' : 'px-8 py-16'}
        >
          <DetailTabBody
            cases={cases}
            item={item}
            panel={panel}
            ws={ws}
            projectKey={projectKey}
            projectId={projectId}
            undoScope={undoScope}
            onPanelChange={onPanelChange}
          />
        </section>
      </div>
    </QaCaseDetailLayout>
  );
}

function DetailTabBody({
  cases,
  item,
  panel,
  ws,
  projectKey,
  projectId,
  undoScope,
  onPanelChange,
}: {
  cases: boolean;
  item: QaCase;
  panel: QaDetailPanel | null;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  undoScope: RefObject<HTMLDivElement | null>;
  onPanelChange: (panel: QaDetailPanel | null) => void;
}) {
  if (!cases) {
    return (
      <p className="text-center text-body-sm text-text-tertiary">{PENDING}</p>
    );
  }
  return (
    <Suspense
      fallback={
        <p className="py-10 text-center text-body-sm text-text-tertiary">
          {TC_LOADING}
        </p>
      }
    >
      <QaTcTab
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        qaCaseId={item.id}
        panelSheet={panel?.sheet}
        panelRow={panel?.row}
        undoScope={undoScope}
        onOpenPanel={(sheet, row) => onPanelChange({ sheet, row })}
        onClosePanel={() => onPanelChange(null)}
      />
    </Suspense>
  );
}

function detailFallback(
  project: ReturnType<typeof useProject>,
  detail: ReturnType<typeof useQaCaseBySeq>,
) {
  if (project.isPending || (project.data !== undefined && detail.isPending)) {
    return <DetailSkeleton />;
  }
  if (isNotFound(detail.error)) {
    return <Notice>{NOT_FOUND}</Notice>;
  }
  const error = detail.error ?? project.error;
  if (error) {
    return (
      <p role="alert" className="px-8 py-6 text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  return null;
}

/** QA 건 상세와 테스트 케이스 탭의 TC 시트 */
export function QaCaseDetailPage({
  ws,
  projectKey,
  seq,
  tab,
  panel,
  onTabChange,
  onPanelChange,
}: QaCaseDetailPageProps) {
  const undoScope = useRef<HTMLDivElement | null>(null);
  const project = useProject(ws, projectKey);
  const detail = useQaCaseBySeq(ws, projectKey, project.data?.id, seq);

  if (isNotFound(project.error)) {
    return <UnviewableDocument />;
  }
  const fallback = detailFallback(project, detail);
  if (fallback) {
    return fallback;
  }
  if (detail.data === undefined) {
    return <DetailSkeleton />;
  }
  return (
    <DetailBody
      item={detail.data}
      tab={tab}
      panel={panel}
      onTabChange={onTabChange}
      onPanelChange={onPanelChange}
      ws={ws}
      projectKey={projectKey}
      projectId={project.data?.id}
      undoScope={undoScope}
    />
  );
}
