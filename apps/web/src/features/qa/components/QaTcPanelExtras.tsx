import { useEffect } from 'react';
import { QaTcBugList } from '@/features/qa/components/QaTcBugList';
import { QaTcBugReportButton } from '@/features/qa/components/QaTcBugReportButton';
import { QaTcRowLinks } from '@/features/qa/components/QaTcRowLinks';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { liveQaTcRow } from '@/features/qa/lib/qa-tc-detail';
import { qaTcRowNeedsBugReport } from '@/features/qa/lib/qa-tc-row-result';

const ESCAPE = 'Escape';

export function overlayOpen(): boolean {
  return (
    document.querySelector('[data-qa-tc-mention-open]') !== null ||
    document.querySelector('[aria-expanded="true"]') !== null ||
    document.querySelector('dialog[open]') !== null
  );
}

export function focusOpenButton(rowId: string) {
  requestAnimationFrame(() => {
    document
      .querySelector<HTMLElement>(`[data-qa-tc-open="${rowId}"]`)
      ?.focus();
  });
}

export function usePanelEscape(close: () => void) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== ESCAPE || overlayOpen()) {
        return;
      }
      event.preventDefault();
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}

export function PanelLinks({
  live,
  ws,
  projectKey,
  readOnly,
  actions,
}: {
  live: NonNullable<ReturnType<typeof liveQaTcRow>>;
  ws?: string;
  projectKey?: string;
  readOnly: boolean;
  actions: QaTcActions;
}) {
  if (!ws || !projectKey) {
    return null;
  }
  return (
    <QaTcRowLinks
      ws={ws}
      projectKey={projectKey}
      links={live.row.links ?? []}
      readOnly={readOnly}
      onChange={(links) =>
        actions.setRowLinks(live.sheet.id, live.row.id, links)
      }
    />
  );
}

export function PanelBugList({
  live,
  ws,
  projectKey,
}: {
  live: NonNullable<ReturnType<typeof liveQaTcRow>>;
  ws?: string;
  projectKey?: string;
}) {
  if (!ws || !projectKey) {
    return null;
  }
  return <QaTcBugList ws={ws} projectKey={projectKey} rowId={live.row.id} />;
}

export function PanelBugButton({
  live,
  ws,
  projectKey,
  qaCaseId,
  qaCaseSeq,
}: {
  live: NonNullable<ReturnType<typeof liveQaTcRow>>;
  ws?: string;
  projectKey?: string;
  qaCaseId?: string;
  qaCaseSeq?: number;
}) {
  if (
    !ws ||
    !projectKey ||
    !qaCaseId ||
    !qaTcRowNeedsBugReport(live.row, live.sheet.columns)
  ) {
    return null;
  }
  return (
    <QaTcBugReportButton
      ws={ws}
      projectKey={projectKey}
      qaCaseId={qaCaseId}
      qaCaseSeq={qaCaseSeq}
      sheetId={live.sheet.id}
      rowId={live.row.id}
      rowIndex={live.index}
      links={live.row.links ?? []}
    />
  );
}
