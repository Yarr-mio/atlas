import type { QaCase } from '@polaris/schema';
import { lazy, Suspense, type RefObject } from 'react';
import { LazyQaBugListPage } from '@/features/qa/components/LazyQaBugListPage';
import { QaProgressTab } from '@/features/qa/components/QaProgressTab';
import type { QaCompletionScope } from '@/features/qa/hooks/use-qa-completion';
import {
  QA_DETAIL_TAB_BUGS,
  type QaDetailPanel,
  type QaDetailTab,
} from '@/features/qa/lib/detail-search';

const TC_LOADING = 'TC를 불러오는 중';

const QaTcTab = lazy(async () => ({
  default: (await import('@/features/qa/components/QaTcTab')).QaTcTab,
}));

/** 버그 리포트 탭과 진행, 확인 탭 */
function OtherTabBody({
  tab,
  item,
  scope,
}: {
  tab: QaDetailTab;
  item: QaCase;
  scope: QaCompletionScope;
}) {
  if (tab === QA_DETAIL_TAB_BUGS) {
    return (
      <LazyQaBugListPage
        ws={scope.ws}
        projectKey={scope.projectKey}
        qaCaseId={item.id}
        embedded
      />
    );
  }
  return <QaProgressTab item={item} scope={scope} />;
}

/** QA 건 상세 탭 본문 */
export function QaCaseTabBody({
  cases,
  tab,
  item,
  panel,
  ws,
  projectKey,
  projectId,
  undoScope,
  onPanelChange,
}: {
  cases: boolean;
  tab: QaDetailTab;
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
      <OtherTabBody
        tab={tab}
        item={item}
        scope={{ ws, projectKey, projectId, qaCaseId: item.id }}
      />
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
        qaCaseSeq={item.seq}
        panelSheet={panel?.sheet}
        panelRow={panel?.row}
        undoScope={undoScope}
        onOpenPanel={(sheet, row) => onPanelChange({ sheet, row })}
        onClosePanel={() => onPanelChange(null)}
      />
    </Suspense>
  );
}
