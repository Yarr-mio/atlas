import { QA_TC_NAME_MAX, type QaTcSheet } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import { Button, cx, IconButton } from '@/ui';

const RENAME_KEY = 'F2';

export interface QaTcSheetTabProps {
  sheet: QaTcSheet;
  selected: boolean;
  readOnly: boolean;
  canDelete: boolean;
  renaming: boolean;
  peers: readonly QaTcPeerSelection[];
  onSelect: () => void;
  onRenameStart: () => void;
  onRenameEnd: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onLocate: (location: QaTcLocation | null) => void;
}

function RenameInput(props: QaTcSheetTabProps) {
  const { sheet } = props;
  return (
    <div className="w-32">
      <QaTcCellInput
        label="시트 이름"
        autoFocus
        value={sheet.name}
        maxLength={QA_TC_NAME_MAX}
        readOnly={false}
        peers={props.peers}
        location={{ sheetId: sheet.id, rowId: null, columnId: null }}
        onWrite={props.onRename}
        onEscape={props.onRenameEnd}
        onLocate={(location) => {
          props.onLocate(location);
          if (location === null) {
            props.onRenameEnd();
          }
        }}
      />
    </div>
  );
}

export function QaTcSheetTab(props: QaTcSheetTabProps) {
  const { sheet, selected, readOnly } = props;
  return (
    <div
      className={cx(
        'flex items-center rounded-control',
        selected ? 'bg-surface-selected' : 'hover:bg-surface-hover',
      )}
    >
      {props.renaming && !readOnly ? (
        <RenameInput {...props} />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          role="tab"
          aria-selected={selected}
          onClick={props.onSelect}
          onDoubleClick={() => {
            if (!readOnly) {
              props.onRenameStart();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === RENAME_KEY && !readOnly) {
              event.preventDefault();
              props.onRenameStart();
            }
          }}
          className={cx(
            'h-8 px-3 text-body-sm',
            selected ? 'font-medium text-text-accent' : 'text-text-secondary',
          )}
        >
          {sheet.name || '이름 없음'}
        </Button>
      )}
      {selected && !readOnly && props.canDelete && (
        <IconButton
          label={`${sheet.name} 시트 삭제`}
          variant="ghost"
          size="sm"
          icon={<Trash2 aria-hidden />}
          onClick={props.onDelete}
        />
      )}
    </div>
  );
}
