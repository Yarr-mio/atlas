import {
  classifyPolicyImport,
  importColumnTitles,
  importPolicyCsv,
  PolicyImportKind,
  type PolicyImportSource,
  type PolicyImportStatus,
  type PolicyImportTarget,
  selectPolicySummary,
} from '@polaris/doc-model';
import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import {
  type PickedCsv,
  toImportSource,
} from '@/editors/policy/csv/lib/read-csv-file';
import { useImportTarget } from '@/editors/policy/csv/hooks/use-import-target';
import { useOverwriteChoices } from '@/editors/policy/csv/hooks/use-overwrite-choices';
import { estimateTableSize } from '@/editors/policy/lib/table-placement';
import type { TablePlacement } from '@/editors/policy/hooks/use-table-placement';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface CsvImportCounts {
  readonly new: number;
  readonly conflict: number;
  readonly invalid: number;
}

function countOf(statuses: readonly PolicyImportStatus[]): CsvImportCounts {
  const counts = { new: 0, conflict: 0, invalid: 0 };
  for (const status of statuses) {
    counts[status.kind] += 1;
  }
  return counts;
}

const conflictIndexes = (statuses: readonly PolicyImportStatus[]) =>
  statuses.flatMap((status, index) =>
    status.kind === PolicyImportKind.Conflict ? [index] : [],
  );

interface ApplyImportInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  placement: TablePlacement;
  /** 가져올 표. 없으면 새 표 */
  tableId: string | undefined;
  title: string;
  source: PolicyImportSource;
  overwrite: ReadonlySet<number>;
  columnCount: number;
}

/** 가져온다. 실행 취소 한 번에 묶인다. 그 사이 한도를 넘었으면 false. 새 표면 보이는 빈 자리에 두고 화면을 옮긴다 */
function applyImport(input: ApplyImportInput): boolean {
  const { doc, undoOrigin, placement, source, overwrite } = input;
  const importInto = (target: PolicyImportTarget) =>
    importPolicyCsv(doc, { target, source, overwrite }, undoOrigin) !== null;
  if (input.tableId) {
    return importInto({ tableId: input.tableId });
  }
  const size = estimateTableSize(input.columnCount, source.rows.length);
  const at = placement.spotFor(size);
  const imported = importInto({ newTable: { title: input.title, at } });
  if (imported) {
    placement.reveal({ ...at, ...size });
  }
  return imported;
}

/**
 * 고른 CSV 하나의 가져오기 계획(POL-10): 열 이름 사용 · 가져올 표 · 겹친 행 처리(기본 건너뛰기)와
 * 그에 따른 판정 · 행 한도. 지운 표를 고르고 있으면 새 표로 본다
 */
export function useCsvImportPlan(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  csv: PickedCsv,
  placement: TablePlacement,
) {
  const [useHeader, setUseHeaderState] = useState(true);
  const { table, target, setTarget: setPickedTarget } = useImportTarget(doc);
  const { overwrite, setChoice, setOnly } = useOverwriteChoices();
  const { rowCount } = useDocSelector(doc, selectPolicySummary);

  const source = useMemo(
    () => toImportSource(csv.rows, useHeader),
    [csv.rows, useHeader],
  );
  const statuses = useMemo(
    () => classifyPolicyImport(table, source),
    [table, source],
  );
  const counts = countOf(statuses);
  const overLimit = rowCount + counts.new > POLICY_ROW_LIMIT;
  const canImport = !overLimit && (counts.new > 0 || overwrite.size > 0);

  const setUseHeader = (value: boolean) => {
    setUseHeaderState(value);
    setOnly([]);
  };
  const setTarget = (value: string) => {
    setPickedTarget(value);
    setOnly([]);
  };
  const setAll = (value: boolean) =>
    setOnly(value ? conflictIndexes(statuses) : []);

  const columnTitles = importColumnTitles(table, source);
  const apply = () =>
    applyImport({
      doc,
      undoOrigin,
      placement,
      tableId: table?.id,
      title: csv.title,
      source,
      overwrite,
      columnCount: columnTitles.length,
    });

  return {
    useHeader,
    setUseHeader,
    target,
    setTarget,
    rows: source.rows,
    statuses,
    columnTitles,
    counts,
    overwrite,
    setChoice,
    setAll,
    overLimit,
    canImport,
    apply,
  };
}

export type CsvImportPlan = ReturnType<typeof useCsvImportPlan>;
