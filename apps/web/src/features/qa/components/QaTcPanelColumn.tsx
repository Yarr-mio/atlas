import {
  QA_TC_CELL_MAX,
  QaTcColumnType,
  type QaTcColumn,
  type QaTcRow,
  type QaTcSheet,
} from '@polaris/schema';
import { qaTcColumnTypeOf } from '@polaris/doc-model';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcSelectCell } from '@/features/qa/components/QaTcSelectCell';
import { QaTcSlashField } from '@/features/qa/components/QaTcSlashField';
import { QaTcStatusCell } from '@/features/qa/components/QaTcStatusCell';
import { QaTcUrlCell } from '@/features/qa/components/QaTcUrlCell';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { useQaTcFormatCaret } from '@/features/qa/hooks/use-qa-tc-format-caret';
import {
  useQaTcSlash,
  type QaTcSlash,
} from '@/features/qa/hooks/use-qa-tc-slash';
import { qaTcDateInput } from '@/features/qa/lib/qa-tc-date';
import { QA_TC_PERSON_AT, slashQuery } from '@/features/qa/lib/qa-tc-slash';
import { qaTcSlashWrite } from '@/features/qa/lib/qa-tc-slash-pick';
import { QA_TC_EMPTY_PANEL } from '@/features/qa/lib/qa-tc-view';

interface PanelColumnProps {
  sheet: QaTcSheet;
  row: QaTcRow;
  column: QaTcColumn;
  title: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
}

export function QaTcPanelColumn(props: PanelColumnProps) {
  const { sheet, row, column, readOnly, actions } = props;
  const slash = useQaTcSlash();
  const value = row.cells[column.id] ?? '';
  const type = qaTcColumnTypeOf(column);
  const stored = (next: string) =>
    type === QaTcColumnType.date ? qaTcDateInput(next) : next;
  const write = (next: string) =>
    actions.setCell(sheet.id, row.id, column.id, stored(next));
  const location = { sheetId: sheet.id, rowId: row.id, columnId: column.id };
  const query = slashQuery(value);
  const typed = (next: string) => {
    slash.track(stored(next), value);
    write(next);
  };
  if ((query !== null || slash.active) && !readOnly) {
    return (
      <PanelSlash
        {...props}
        value={value}
        query={query}
        slash={slash}
        location={location}
        write={typed}
        onPicked={write}
      />
    );
  }
  return panelBody({ ...props, value, location, write: typed });
}

function panelBody({
  sheet,
  column,
  title,
  value,
  readOnly,
  peers,
  location,
  actions,
  onLocate,
  onEscape,
  write,
}: PanelColumnProps & {
  value: string;
  location: QaTcLocation;
  write: (value: string) => void;
}) {
  const type = qaTcColumnTypeOf(column);
  const choice = choiceCell({
    type,
    column,
    value,
    title,
    readOnly,
    write,
    sheet,
    actions,
  });
  if (choice) {
    return choice;
  }
  if (type === QaTcColumnType.url) {
    return (
      <QaTcUrlCell
        panel
        value={value}
        label={title}
        readOnly={readOnly}
        location={location}
        onEscape={onEscape}
        write={write}
      />
    );
  }
  return (
    <PanelText
      title={title}
      value={value}
      type={type}
      readOnly={readOnly}
      location={location}
      peers={peers}
      onLocate={onLocate}
      onEscape={onEscape}
      write={write}
    />
  );
}

function PanelSlash({
  sheet,
  column,
  title,
  value,
  query,
  slash,
  readOnly,
  location,
  peers,
  actions,
  onLocate,
  onEscape,
  write,
  onPicked,
}: {
  sheet: QaTcSheet;
  column: QaTcColumn;
  title: string;
  value: string;
  query: string | null;
  slash: QaTcSlash;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
  write: (value: string) => void;
  onPicked: (value: string) => void;
}) {
  return (
    <QaTcSlashField
      slash={slash}
      query={query}
      onPick={(pick) =>
        onPicked(
          qaTcSlashWrite(pick, (next) =>
            actions.setColumnType(sheet.id, column.id, next),
          ),
        )
      }
    >
      <PanelText
        title={title}
        value={value}
        type={QaTcColumnType.text}
        readOnly={readOnly}
        location={location}
        peers={peers}
        onLocate={onLocate}
        onEscape={onEscape}
        write={write}
      />
    </QaTcSlashField>
  );
}

function PanelText({
  title,
  value,
  type,
  readOnly,
  location,
  peers,
  onLocate,
  onEscape,
  write,
}: {
  title: string;
  value: string;
  type: string;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onLocate: (location: QaTcLocation | null) => void;
  onEscape: () => void;
  write: (value: string) => void;
}) {
  const formatCaret = useQaTcFormatCaret(title, value);
  return (
    <QaTcCellInput
      panel
      label={title}
      value={value}
      maxLength={QA_TC_CELL_MAX}
      multiline={type === QaTcColumnType.text}
      mention={type === QaTcColumnType.text || type === QaTcColumnType.person}
      placeholder={
        type === QaTcColumnType.date ? 'YYYY-MM-DD' : QA_TC_EMPTY_PANEL
      }
      autoFocus={
        formatCaret ||
        (type === QaTcColumnType.person && value === QA_TC_PERSON_AT)
      }
      readOnly={readOnly}
      location={location}
      peers={peers}
      onLocate={onLocate}
      onWrite={write}
      onEscape={onEscape}
    />
  );
}

function choiceCell({
  type,
  column,
  value,
  title,
  readOnly,
  write,
  sheet,
  actions,
}: {
  type: string;
  column: QaTcColumn;
  value: string;
  title: string;
  readOnly: boolean;
  write: (value: string) => void;
  sheet: QaTcSheet;
  actions: QaTcActions;
}) {
  const onOptions = (options: QaTcColumn['options']) =>
    actions.setColumnOptions(sheet.id, column.id, options ?? []);
  if (type === QaTcColumnType.status) {
    return (
      <QaTcStatusCell
        column={column}
        value={value}
        label={title}
        readOnly={readOnly}
        onWrite={write}
        onOptions={onOptions}
      />
    );
  }
  if (type === QaTcColumnType.select) {
    return (
      <QaTcSelectCell
        column={column}
        value={value}
        label={title}
        readOnly={readOnly}
        onWrite={write}
        onOptions={onOptions}
      />
    );
  }
  return null;
}
