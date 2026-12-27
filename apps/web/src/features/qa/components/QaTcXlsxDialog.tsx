import type { QaTcSheet } from '@polaris/schema';
import { useState } from 'react';
import { QaDialog } from '@/features/qa/components/QaDialog';
import { QaTcXlsxPreview } from '@/features/qa/components/QaTcXlsxPreview';
import type { useQaTcXlsx } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { applyXlsxEnvColumns } from '@/features/qa/lib/qa-tc-xlsx-env';
import { Button, Select } from '@/ui';

function suggestedColumns(
  preview: ReturnType<typeof useQaTcXlsx>['preview'],
): Set<string> {
  return new Set(
    (preview?.sheets ?? []).flatMap((item) =>
      item.candidates
        .filter((candidate) => candidate.suggested)
        .map((candidate) => candidate.columnId),
    ),
  );
}

const ONE_ROW = '1';
const TWO_ROWS = '2';
const TWO_HEADER_ROWS = 2;
const HEADER_OPTIONS = [
  { value: ONE_ROW, label: '1줄' },
  { value: TWO_ROWS, label: '2줄' },
];

export interface QaTcXlsxDialogProps {
  xlsx: ReturnType<typeof useQaTcXlsx>;
  /** 현재 문서 기준 추가 상한 오류 */
  limitProblem: (sheets: readonly QaTcSheet[]) => string | null;
  applyError: string | null;
  pending: boolean;
  onApply: (sheets: QaTcSheet[]) => void;
}

type Preview = NonNullable<ReturnType<typeof useQaTcXlsx>['preview']>;

function XlsxDialogFooter({
  onClose,
  disabled,
  onApply,
}: {
  onClose: () => void;
  disabled: boolean;
  onApply: () => void;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        취소
      </Button>
      <Button disabled={disabled} onClick={onApply}>
        가져오기
      </Button>
    </>
  );
}

function XlsxDialogContent({
  xlsx,
  preview,
  selected,
  toggle,
  error,
}: {
  xlsx: ReturnType<typeof useQaTcXlsx>;
  preview: Preview;
  selected: ReadonlySet<string>;
  toggle: (columnId: string, checked: boolean) => void;
  error: string | null;
}) {
  return (
    <div className="flex max-h-[60vh] flex-col gap-4 overflow-auto">
      <Select
        label="머리글 줄 수"
        size="sm"
        className="w-32"
        value={String(xlsx.headerRows)}
        options={HEADER_OPTIONS}
        onChange={(value) =>
          xlsx.setHeaderRows(value === TWO_ROWS ? TWO_HEADER_ROWS : 1)
        }
      />
      <QaTcXlsxPreview
        sheets={preview.sheets}
        selected={selected}
        onToggle={toggle}
      />
      {error && (
        <p role="alert" className="text-body-sm text-text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** xlsx 가져오기 미리보기, 머리글 줄 수 선택 */
export function QaTcXlsxDialog(props: QaTcXlsxDialogProps) {
  const { picked, preview } = props.xlsx;
  if (!picked || !preview) {
    return null;
  }
  return <XlsxDialogBody {...props} picked={picked} preview={preview} />;
}

function XlsxDialogBody({
  xlsx,
  limitProblem,
  applyError,
  pending,
  onApply,
  picked,
  preview,
}: QaTcXlsxDialogProps & {
  picked: NonNullable<ReturnType<typeof useQaTcXlsx>['picked']>;
  preview: Preview;
}) {
  const [choice, setChoice] = useState<{
    source: typeof preview;
    ids: Set<string>;
  }>(() => ({ source: preview, ids: suggestedColumns(preview) }));
  const selected =
    choice.source === preview ? choice.ids : suggestedColumns(preview);
  const applied = applyXlsxEnvColumns(preview.sheets, selected);
  const sheets = applied.sheets;
  const error =
    preview.error ??
    applied.error ??
    (sheets.length > 0 ? limitProblem(sheets) : null) ??
    applyError;
  const toggle = (columnId: string, checked: boolean) => {
    const ids = new Set(selected);
    if (checked) {
      ids.add(columnId);
    } else {
      ids.delete(columnId);
    }
    setChoice({ source: preview, ids });
  };
  return (
    <QaDialog
      open
      onClose={xlsx.close}
      size="large"
      title="xlsx 업로드"
      description={`${picked.name} 내용을 새 시트로 추가합니다. 기존 시트는 바뀌지 않습니다.`}
      footer={
        <XlsxDialogFooter
          onClose={xlsx.close}
          disabled={error !== null || pending || sheets.length === 0}
          onApply={() => onApply(sheets)}
        />
      }
    >
      <XlsxDialogContent
        xlsx={xlsx}
        preview={preview}
        selected={selected}
        toggle={toggle}
        error={error}
      />
    </QaDialog>
  );
}
