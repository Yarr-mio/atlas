import { useEffect, type KeyboardEvent } from 'react';
import type { QaTcContent } from '@polaris/schema';
import { QaTcBugReportButton } from '@/features/qa/components/QaTcBugReportButton';
import {
  QaTcDetailFields,
  QaTcPanelName,
} from '@/features/qa/components/QaTcDetailFields';
import { QaTcOutcomeBadge } from '@/features/qa/components/QaTcOutcomeBadge';
import { QaTcRowLinks } from '@/features/qa/components/QaTcRowLinks';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import {
  liveQaTcRow,
  QA_TC_DELETED_NOTICE,
  qaTcPanelTitle,
} from '@/features/qa/lib/qa-tc-detail';
import { qaTcRowNeedsBugReport } from '@/features/qa/lib/qa-tc-row-result';
import { RightPanel } from '@/shared/right-panel';

const ESCAPE = 'Escape';

function overlayOpen(): boolean {
  return (
    document.querySelector('[data-qa-tc-mention-open]') !== null ||
    document.querySelector('[aria-expanded="true"]') !== null ||
    document.querySelector('dialog[open]') !== null
  );
}

function focusOpenButton(rowId: string) {
  requestAnimationFrame(() => {
    document
      .querySelector<HTMLElement>(`[data-qa-tc-open="${rowId}"]`)
      ?.focus();
  });
}

export function QaTcDetailPanel({
  content,
  sheetId,
  rowId,
  readOnly,
  peers,
  actions,
  onLocate,
  onClose,
  ws,
  projectKey,
}: {
  content: QaTcContent;
  sheetId: string;
  rowId: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onClose: () => void;
  ws?: string;
  projectKey?: string;
}) {
  const live = liveQaTcRow(content, sheetId, rowId);
  const close = () => {
    onClose();
    focusOpenButton(rowId);
  };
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
  const onEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== ESCAPE || overlayOpen()) {
      return;
    }
    event.preventDefault();
    close();
  };
  return (
    <PanelView
      live={live}
      readOnly={readOnly}
      peers={peers}
      actions={actions}
      onLocate={onLocate}
      onEscape={onEscape}
      onClose={close}
      ws={ws}
      projectKey={projectKey}
    />
  );
}

function PanelView({
  live,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
  onClose,
  ws,
  projectKey,
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: (event: KeyboardEvent<HTMLDivElement>) => void;
  onClose: () => void;
  ws?: string;
  projectKey?: string;
}) {
  return (
    <RightPanel
      title={qaTcPanelTitle(live)}
      heading={panelHeading({
        live,
        readOnly,
        peers,
        actions,
        onLocate,
        onEscape: onClose,
      })}
      onClose={onClose}
    >
      <div onKeyDown={onEscape}>
        <PanelBody
          live={live}
          readOnly={readOnly}
          peers={peers}
          actions={actions}
          onLocate={onLocate}
          onEscape={onClose}
          ws={ws}
          projectKey={projectKey}
        />
      </div>
    </RightPanel>
  );
}

function PanelBody({
  live,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
  ws,
  projectKey,
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
  ws?: string;
  projectKey?: string;
}) {
  if (!live) {
    return (
      <p className="px-4 py-6 text-body-sm text-text-secondary">
        {QA_TC_DELETED_NOTICE}
      </p>
    );
  }
  return (
    <>
      <QaTcDetailFields
        sheet={live.sheet}
        row={live.row}
        readOnly={readOnly}
        peers={peers}
        actions={actions}
        onLocate={onLocate}
        onEscape={onEscape}
      />
      {ws && projectKey && (
        <QaTcRowLinks
          ws={ws}
          projectKey={projectKey}
          links={live.row.links ?? []}
          readOnly={readOnly}
          onChange={(links) =>
            actions.setRowLinks(live.sheet.id, live.row.id, links)
          }
        />
      )}
      {ws &&
        projectKey &&
        qaTcRowNeedsBugReport(live.row, live.sheet.columns) && (
          <QaTcBugReportButton ws={ws} projectKey={projectKey} />
        )}
    </>
  );
}

function panelHeading({
  live,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
}) {
  if (!live) {
    return undefined;
  }
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <QaTcPanelName
        sheet={live.sheet}
        row={live.row}
        index={live.index}
        readOnly={readOnly}
        peers={peers}
        actions={actions}
        onLocate={onLocate}
        onEscape={onEscape}
      />
      <QaTcOutcomeBadge row={live.row} columns={live.sheet.columns} />
    </div>
  );
}
