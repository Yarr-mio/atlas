import type { QaTcContent } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QaTcSheetTab } from '@/features/qa/components/QaTcSheetTab';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import { Button } from '@/ui';
import type { ReactNode } from 'react';

export interface QaTcSheetsProps {
  content: QaTcContent;
  activeId: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  onSelect: (sheetId: string) => void;
  onAdd: () => void;
  onRename: (sheetId: string, name: string) => void;
  onDelete: (sheetId: string) => void;
  onLocate: (location: QaTcLocation | null) => void;
  upload?: ReactNode;
}

export function QaTcSheets(props: QaTcSheetsProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const { content, readOnly } = props;
  return (
    <div
      className="flex flex-wrap items-center gap-1"
      role="tablist"
      aria-label="시트"
    >
      {content.sheets.map((sheet) => (
        <QaTcSheetTab
          key={sheet.id}
          sheet={sheet}
          selected={sheet.id === props.activeId}
          readOnly={readOnly}
          canDelete={content.sheets.length > 1}
          renaming={renaming === sheet.id}
          peers={props.peers}
          onSelect={() => props.onSelect(sheet.id)}
          onRenameStart={() => setRenaming(sheet.id)}
          onRenameEnd={() => setRenaming(null)}
          onRename={(name) => props.onRename(sheet.id, name)}
          onDelete={() => props.onDelete(sheet.id)}
          onLocate={props.onLocate}
        />
      ))}
      {!readOnly && (
        <div className="ml-3 flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Plus aria-hidden />}
            onClick={props.onAdd}
          >
            시트 추가
          </Button>
          {props.upload}
        </div>
      )}
    </div>
  );
}
