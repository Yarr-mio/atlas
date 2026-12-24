import { QaBugLinkKind, qaBugTcNumber, qaCaseKey } from '@polaris/schema';
import { useState } from 'react';
import { qaTcWorkbookApi } from '@/features/qa/api/tc-workbook';
import type { QaBugFormLink } from '@/features/qa/lib/bug-form';
import { useQaCases } from '@/features/qa/hooks/use-qa-cases';
import { Button, Select } from '@/ui';

interface TcRowOption {
  sheetId: string;
  rowId: string;
  label: string;
}

async function loadTcRows(input: {
  ws: string;
  projectKey: string;
  qaCaseId: string;
  seq: number;
  hidden: ReadonlySet<string>;
}): Promise<TcRowOption[]> {
  const workbook = await qaTcWorkbookApi.get(
    input.ws,
    input.projectKey,
    input.qaCaseId,
  );
  return workbook.content.sheets
    .flatMap((sheet) =>
      sheet.rows.map((row, index) => ({
        sheetId: sheet.id,
        rowId: row.id,
        label: `${qaCaseKey(input.seq)} · ${qaBugTcNumber(index)}`,
      })),
    )
    .filter((item) => !input.hidden.has(`${item.sheetId}:${item.rowId}`));
}

function TcRowButtons({
  qaCaseId,
  rows,
  onAdd,
}: {
  qaCaseId: string;
  rows: readonly TcRowOption[];
  onAdd: (link: QaBugFormLink) => void;
}) {
  return rows.map((row) => (
    <Button
      key={`${row.sheetId}:${row.rowId}`}
      variant="ghost"
      size="sm"
      className="justify-start"
      onClick={() =>
        onAdd({
          key: `tc:${row.sheetId}:${row.rowId}`,
          label: row.label,
          input: {
            kind: QaBugLinkKind.enum.tc,
            qaCaseId,
            sheetId: row.sheetId,
            rowId: row.rowId,
          },
        })
      }
    >
      {row.label}
    </Button>
  ));
}

/** QA 건의 TC 행을 연결 후보로 고름 */
export function QaBugTcAdd({
  ws,
  projectKey,
  projectId,
  hidden,
  onAdd,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  hidden: ReadonlySet<string>;
  onAdd: (link: QaBugFormLink) => void;
}) {
  const cases = useQaCases(ws, projectKey, projectId);
  const [qaCaseId, setQaCaseId] = useState('');
  const [rows, setRows] = useState<TcRowOption[]>([]);
  const options = (cases.data?.items ?? []).map((item) => ({
    value: item.id,
    label: `${item.key} · ${item.name}`,
  }));
  return (
    <div className="flex flex-col gap-2">
      <Select
        label="QA 건"
        hideLabel
        value={qaCaseId}
        placeholder="QA 건"
        options={options}
        onChange={(id) => {
          setQaCaseId(id);
          const picked = cases.data?.items.find((item) => item.id === id);
          void loadTcRows({
            ws,
            projectKey,
            qaCaseId: id,
            seq: picked?.seq ?? 0,
            hidden,
          })
            .then(setRows)
            .catch(() => setRows([]));
        }}
      />
      <TcRowButtons qaCaseId={qaCaseId} rows={rows} onAdd={onAdd} />
    </div>
  );
}
