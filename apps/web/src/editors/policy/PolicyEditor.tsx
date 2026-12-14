import { addPolicyTable, selectPolicySummary } from '@polaris/doc-model';
import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { Download, Link2, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { Canvas, type CanvasToolbarProps } from '@/editors/canvas';
import { AddTableDialog } from '@/editors/policy/AddTableDialog';
import { CsvImport } from '@/editors/policy/csv/CsvImport';
import { useCsvChooser } from '@/editors/policy/csv/use-csv-chooser';
import { PolicyEditorContext } from '@/editors/policy/policy-editor-context';
import { PolicyEmptyState } from '@/editors/policy/PolicyEmptyState';
import { PolicyTableCard } from '@/editors/policy/PolicyTableCard';
import { nextTablePosition } from '@/editors/policy/table-placement';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

const renderTable = (id: string) => <PolicyTableCard tableId={id} />;
const NOTHING = () => undefined;

/** 관계 수는 W04-06 전까지 0이다 */
const countText = (tables: number) => `표 ${tables} · 표 관계 0 · 행 관계 0`;

function toolbarOf(
  onAddTable: () => void,
  onImportCsv: () => void,
): CanvasToolbarProps {
  return {
    actions: [
      { label: 'CSV 가져오기', icon: <Download />, onClick: onImportCsv },
      { label: '관계 연결', icon: <Link2 />, onClick: NOTHING, disabled: true },
    ],
    create: { label: '표 추가', icon: <Plus />, onClick: onAddTable },
  };
}

/** 정책 정의표 편집기(POL-1 · POL-T): 공통 캔버스 위 표 카드들 */
export function PolicyEditor({ doc, undoOrigin }: PolicyEditorProps) {
  const summary = useDocSelector(doc, selectPolicySummary);
  const [naming, setNaming] = useState(false);
  const rowLimitReached = summary.rowCount >= POLICY_ROW_LIMIT;
  const context = useMemo(
    () => ({ doc, undoOrigin, rowLimitReached }),
    [doc, undoOrigin, rowLimitReached],
  );
  const { inputRef: csvInput, choose: chooseCsv } = useCsvChooser();
  const toolbar = useMemo(
    () => toolbarOf(() => setNaming(true), chooseCsv),
    [chooseCsv],
  );
  const empty = summary.tableCount === 0;

  const createTable = (title: string) => {
    addPolicyTable(doc, { title, at: nextTablePosition(doc) }, undoOrigin);
    setNaming(false);
  };

  return (
    <PolicyEditorContext value={context}>
      <div className="relative h-full">
        <Canvas
          doc={doc}
          renderNode={renderTable}
          count={countText(summary.tableCount)}
          toolbar={empty ? undefined : toolbar}
          origin={undoOrigin}
        />
        {empty && (
          <PolicyEmptyState
            onAddTable={() => setNaming(true)}
            onImportCsv={chooseCsv}
          />
        )}
      </div>
      <AddTableDialog
        open={naming}
        onClose={() => setNaming(false)}
        onSubmit={createTable}
      />
      <CsvImport doc={doc} undoOrigin={undoOrigin} inputRef={csvInput} />
    </PolicyEditorContext>
  );
}
