import type { importQaTcSheets } from '@polaris/doc-model';
import type { QaTcContent, QaTcSheet } from '@polaris/schema';
import { useEffect, useRef } from 'react';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { xlsxImportProblem } from '@/features/qa/lib/qa-tc-xlsx-limit';

type Doc = Parameters<typeof importQaTcSheets>[0];

interface ApplyOptions {
  doc: Doc;
  content: QaTcContent;
  actions: QaTcActions;
  loaded: boolean;
  readOnly: boolean;
  pending: QaTcXlsxPending | null;
  onPendingDone: () => void;
  onImported: (sheetId: string) => void;
  onNotice: (message: string | null) => void;
}

function defaultSheetId(
  content: QaTcContent,
  fromEmpty: boolean,
): string | null {
  return fromEmpty && content.sheets.length === 1
    ? (content.sheets[0]?.id ?? null)
    : null;
}

function applySheets(
  options: ApplyOptions,
  sheets: readonly QaTcSheet[],
  fromEmpty: boolean,
): string | null {
  const result = options.actions.importSheets(
    sheets,
    defaultSheetId(options.content, fromEmpty),
  );
  if (result.firstId) {
    options.onImported(result.firstId);
  }
  return result.error;
}

/** 빈 상태에서 고른 xlsx를 협업 문서 연결 뒤 한 번 적용 */
function usePendingImport(options: ApplyOptions) {
  const applied = useRef<QaTcXlsxPending | null>(null);
  const latest = useRef(options);
  const { pending, loaded, readOnly } = options;
  useEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    if (!pending || !loaded || applied.current === pending) {
      return;
    }
    applied.current = pending;
    const current = latest.current;
    if (!readOnly) {
      current.onNotice(applySheets(current, pending.sheets, pending.fromEmpty));
    }
    current.onPendingDone();
  }, [pending, loaded, readOnly]);
}

export function useQaTcXlsxApply(options: ApplyOptions) {
  usePendingImport(options);
  const limitProblem = (sheets: readonly QaTcSheet[]) =>
    xlsxImportProblem(options.doc, sheets, null);
  return {
    limitProblem,
    apply: (sheets: QaTcSheet[]) =>
      options.loaded
        ? applySheets(options, sheets, false)
        : 'TC 문서를 불러온 뒤 다시 시도해 주세요.',
  };
}
