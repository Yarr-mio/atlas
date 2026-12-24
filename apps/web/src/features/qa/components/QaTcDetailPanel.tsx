import { type KeyboardEvent } from 'react';
import type { QaTcContent } from '@polaris/schema';
import {
  QaTcDetailFields,
  QaTcPanelName,
} from '@/features/qa/components/QaTcDetailFields';
import { QaTcOutcomeBadge } from '@/features/qa/components/QaTcOutcomeBadge';
import {
  focusOpenButton,
  overlayOpen,
  PanelBugButton,
  PanelBugList,
  PanelLinks,
  usePanelEscape,
} from '@/features/qa/components/QaTcPanelExtras';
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
import { RightPanel } from '@/shared/right-panel';

const ESCAPE = 'Escape';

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
  qaCaseId,
  qaCaseSeq,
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
  qaCaseId?: string;
  qaCaseSeq?: number;
}) {
  const live = liveQaTcRow(content, sheetId, rowId);
  const close = () => {
    onClose();
    focusOpenButton(rowId);
  };
  usePanelEscape(close);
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
      qaCaseId={qaCaseId}
      qaCaseSeq={qaCaseSeq}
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
  qaCaseId,
  qaCaseSeq,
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
  qaCaseId?: string;
  qaCaseSeq?: number;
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
          qaCaseId={qaCaseId}
          qaCaseSeq={qaCaseSeq}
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
  qaCaseId,
  qaCaseSeq,
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
  ws?: string;
  projectKey?: string;
  qaCaseId?: string;
  qaCaseSeq?: number;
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
      <PanelLinks
        live={live}
        ws={ws}
        projectKey={projectKey}
        readOnly={readOnly}
        actions={actions}
      />
      <PanelBugList live={live} ws={ws} projectKey={projectKey} />
      <PanelBugButton
        live={live}
        ws={ws}
        projectKey={projectKey}
        qaCaseId={qaCaseId}
        qaCaseSeq={qaCaseSeq}
      />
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
