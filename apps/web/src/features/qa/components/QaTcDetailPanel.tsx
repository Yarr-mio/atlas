import { useEffect, type KeyboardEvent } from 'react';
import type { QaTcContent } from '@polaris/schema';
import {
  QaTcDetailFields,
  QaTcPanelName,
} from '@/features/qa/components/QaTcDetailFields';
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
}: {
  content: QaTcContent;
  sheetId: string;
  rowId: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onClose: () => void;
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
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: (event: KeyboardEvent<HTMLDivElement>) => void;
  onClose: () => void;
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
}: {
  live: ReturnType<typeof liveQaTcRow>;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
}) {
  if (!live) {
    return (
      <p className="px-4 py-6 text-body-sm text-text-secondary">
        {QA_TC_DELETED_NOTICE}
      </p>
    );
  }
  return (
    <QaTcDetailFields
      sheet={live.sheet}
      row={live.row}
      readOnly={readOnly}
      peers={peers}
      actions={actions}
      onLocate={onLocate}
      onEscape={onEscape}
    />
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
  );
}
