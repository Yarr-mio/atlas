import type { QaCase } from '@polaris/schema';
import { useRef, useState, type RefObject } from 'react';
import { EditQaCaseDialog } from '@/features/qa/components/EditQaCaseDialog';
import { QaCaseDetailLayout } from '@/features/qa/components/QaCaseDetailLayout';
import { QaCompletionActions } from '@/features/qa/components/QaCompletionActions';
import { QaCaseTabBody } from '@/features/qa/components/QaCaseTabBody';
import { QaStatusField } from '@/features/qa/components/QaStatusField';
import { useCanEditQa } from '@/features/qa/hooks/use-can-edit-qa';
import { useQaCaseBySeq } from '@/features/qa/hooks/use-qa-case';
import {
  QA_DETAIL_TAB_DEFAULT,
  QA_DETAIL_TAB_LABEL,
  QA_DETAIL_TABS,
  type QaDetailPanel,
  type QaDetailTab,
} from '@/features/qa/lib/detail-search';
import { targetLabel } from '@/features/qa/lib/create-refs';
import {
  detailMetaLine,
  QA_EMPTY_LABEL,
  targetNames,
} from '@/features/qa/lib/labels';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Button, cx, Skeleton } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NOT_FOUND = 'QA 건을 찾을 수 없습니다';
const LOAD_FAILED = 'QA 건을 불러오지 못했습니다.';
const LOADING_LABEL = 'QA 건을 불러오는 중';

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

function DetailHeader({
  item,
  ws,
  projectKey,
  projectId,
  onEdit,
}: {
  item: QaCase;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  onEdit: () => void;
}) {
  const canEdit = useCanEditQa(ws);
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
      <h1 className="min-w-0 text-h1 font-semibold text-text">
        {item.key} {item.name}
      </h1>
      <QaStatusField
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        item={item}
      />
      <div className="ml-auto flex items-center gap-2.5">
        {canEdit && (
          <Button size="sm" variant="secondary" onClick={onEdit}>
            수정
          </Button>
        )}
        <QaCompletionActions
          item={item}
          scope={{ ws, projectKey, projectId, qaCaseId: item.id }}
        />
      </div>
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

function DetailMeta({ item }: { item: QaCase }) {
  const targets = targetNames(item.targets.map(targetLabel));
  return (
    <p className="px-8 pt-5 text-caption text-text-secondary">
      대상{' '}
      {targets === '' ? (
        QA_EMPTY_LABEL
      ) : (
        <span className="text-text-accent">{targets}</span>
      )}
      {' · '}
      {detailMetaLine(item)}
    </p>
  );
}

interface DetailBodyProps {
  item: QaCase;
  tab: QaDetailTab;
  panel: QaDetailPanel | null;
  onTabChange: (tab: QaDetailTab) => void;
  onPanelChange: (panel: QaDetailPanel | null) => void;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  undoScope: RefObject<HTMLDivElement | null>;
  onEdit: () => void;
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
  onEdit,
}: DetailBodyProps) {
  const cases = tab === QA_DETAIL_TAB_DEFAULT;
  return (
    <QaCaseDetailLayout undoScope={undoScope}>
      <div className="flex min-h-full flex-col bg-surface-subtle">
        <DetailHeader
          item={item}
          ws={ws}
          projectKey={projectKey}
          projectId={projectId}
          onEdit={onEdit}
        />
        <DetailTabs current={tab} onChange={onTabChange} />
        <DetailMeta item={item} />
        <section
          role="tabpanel"
          aria-label={QA_DETAIL_TAB_LABEL[tab]}
          className="px-8 py-5"
        >
          <QaCaseTabBody
            cases={cases}
            tab={tab}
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

/** 상세 본문과 TC 시트 되돌리기 범위 밖의 수정 창 */
function EditableDetail(props: Omit<DetailBodyProps, 'onEdit'>) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <DetailBody {...props} onEdit={() => setEditing(true)} />
      {editing && (
        <EditQaCaseDialog
          ws={props.ws}
          projectKey={props.projectKey}
          projectId={props.projectId}
          item={props.item}
          onClose={() => setEditing(false)}
        />
      )}
    </>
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
  // 다시 읽기만 실패하면 화면과 작성 중 입력 유지
  const error = detail.error ?? project.error;
  if (error && !detail.data) {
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
    <EditableDetail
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
