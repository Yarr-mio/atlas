import {
  QA_TC_NAME_MAX,
  QA_TC_NOTE_MAX,
  QaTcColumnKind,
  type QaTcRow,
  type QaTcSheet,
} from '@polaris/schema';
import type { ReactNode } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcEnvResults } from '@/features/qa/components/QaTcEnvResults';
import { QaTcPanelColumn } from '@/features/qa/components/QaTcPanelColumn';
import { QaTcResultButtons } from '@/features/qa/components/QaTcResultButtons';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { hidesQaTcResult } from '@/features/qa/lib/qa-tc-selection-range';
import {
  columnHeadLabel,
  QA_TC_EMPTY_PANEL,
  rowNameLabel,
} from '@/features/qa/lib/qa-tc-view';
import { cx } from '@/ui';

function Section({
  title,
  children,
  divided = true,
}: {
  title: string;
  children: ReactNode;
  divided?: boolean;
}) {
  return (
    <section
      className={cx(
        'flex flex-col gap-1 px-4 py-3',
        divided && 'border-b border-border-subtle',
      )}
    >
      <h3 className="text-caption font-medium text-text-secondary">{title}</h3>
      {children}
    </section>
  );
}

function PanelInput({
  label,
  value,
  maxLength,
  multiline,
  mention,
  placeholder,
  readOnly,
  location,
  peers,
  onLocate,
  onWrite,
  onEscape,
}: {
  label: string;
  value: string;
  maxLength: number;
  multiline?: boolean;
  mention?: boolean;
  placeholder?: string;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onLocate: (location: QaTcLocation | null) => void;
  onWrite: (value: string) => void;
  onEscape: () => void;
}) {
  return (
    <QaTcCellInput
      panel
      label={label}
      value={value}
      maxLength={maxLength}
      multiline={multiline}
      mention={mention}
      placeholder={placeholder}
      readOnly={readOnly}
      location={location}
      peers={peers}
      onLocate={onLocate}
      onWrite={onWrite}
      onEscape={onEscape}
    />
  );
}

interface FieldProps {
  sheet: QaTcSheet;
  row: QaTcRow;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
}

/** 패널 상단 행 이름 */
export function QaTcPanelName({
  sheet,
  row,
  index,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
}: FieldProps & { index: number }) {
  return (
    <div className="min-w-0 flex-1 [&_input]:text-h3 [&_input]:font-semibold">
      <PanelInput
        label="행 이름"
        value={row.name}
        maxLength={QA_TC_NAME_MAX}
        placeholder={rowNameLabel('', index)}
        readOnly={readOnly}
        location={{ sheetId: sheet.id, rowId: row.id, columnId: null }}
        peers={peers}
        onLocate={onLocate}
        onWrite={(value) =>
          actions.setRowField(sheet.id, row.id, 'name', value)
        }
        onEscape={onEscape}
      />
    </div>
  );
}

function NoteField({
  sheet,
  row,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
}: FieldProps) {
  return (
    <Section title="비고" divided={false}>
      <PanelInput
        label="비고"
        value={row.note}
        maxLength={QA_TC_NOTE_MAX}
        multiline
        mention
        placeholder={QA_TC_EMPTY_PANEL}
        readOnly={readOnly}
        location={{ sheetId: sheet.id, rowId: row.id, columnId: null }}
        peers={peers}
        onLocate={onLocate}
        onWrite={(value) =>
          actions.setRowField(sheet.id, row.id, 'note', value)
        }
        onEscape={onEscape}
      />
    </Section>
  );
}

function UserColumns({
  sheet,
  row,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
}: FieldProps) {
  return sheet.columns.map((column, columnIndex) => {
    if (column.kind === QaTcColumnKind.envResult) {
      return null;
    }
    const title = column.title || columnHeadLabel(columnIndex, column.label);
    return (
      <Section key={column.id} title={title}>
        <QaTcPanelColumn
          sheet={sheet}
          row={row}
          column={column}
          title={title}
          readOnly={readOnly}
          peers={peers}
          actions={actions}
          onLocate={onLocate}
          onEscape={onEscape}
        />
      </Section>
    );
  });
}

export function QaTcDetailFields({
  sheet,
  row,
  readOnly,
  peers,
  actions,
  onLocate,
  onEscape,
}: FieldProps) {
  const shared = { sheet, row, readOnly, peers, actions, onLocate, onEscape };
  return (
    <div>
      <UserColumns {...shared} />
      <QaTcEnvResults
        sheet={sheet}
        row={row}
        readOnly={readOnly}
        actions={actions}
      />
      <div className="border-b border-border-subtle">
        {!hidesQaTcResult(sheet) && (
          <Section title="결과" divided={false}>
            <QaTcResultButtons
              label="결과"
              value={row.result}
              readOnly={readOnly}
              onChange={(result) => actions.setResult(sheet.id, row.id, result)}
            />
          </Section>
        )}
        <NoteField {...shared} />
      </div>
    </div>
  );
}
