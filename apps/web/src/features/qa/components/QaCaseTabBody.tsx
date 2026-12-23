import type { QaCase } from '@polaris/schema';
import { lazy, Suspense, type RefObject } from 'react';
import { LazyQaBugListPage } from '@/features/qa/components/LazyQaBugListPage';
import {
  QA_DETAIL_TAB_BUGS,
  type QaDetailPanel,
  type QaDetailTab,
} from '@/features/qa/lib/detail-search';

const PENDING = '준비 중';
const TC_LOADING = 'TC를 불러오는 중';

const QaTcTab = lazy(async () => ({
  default: (await import('@/features/qa/components/QaTcTab')).QaTcTab,
}));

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
    if (tab === QA_DETAIL_TAB_BUGS) {
      return (
        <LazyQaBugListPage
          ws={ws}
          projectKey={projectKey}
          qaCaseId={item.id}
          embedded
        />
      );
    }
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
