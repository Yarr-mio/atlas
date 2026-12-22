import { Plus } from 'lucide-react';
import {
  QA_TC_CONTENT_MAX_BYTES,
  QA_TC_SHEET_LIMIT,
  QaTcContent,
  type QaTcSheet,
} from '@polaris/schema';
import { QaTcXlsxImport } from '@/features/qa/components/QaTcXlsxImport';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { QA_TC_XLSX_LIMIT } from '@/features/qa/lib/qa-tc-xlsx-convert';
import { errorMessage } from '@/shared/api-client';
import { Button } from '@/ui';

/** 빈 상태에서 가져올 시트만으로 상한 검사, 기본 시트는 제거 예정 */
function emptyLimitProblem(sheets: readonly QaTcSheet[]): string | null {
  const content = { sheets: [...sheets] };
  const bytes = new TextEncoder().encode(JSON.stringify(content)).length;
  return sheets.length > QA_TC_SHEET_LIMIT ||
    bytes > QA_TC_CONTENT_MAX_BYTES ||
    !QaTcContent.safeParse(content).success
    ? QA_TC_XLSX_LIMIT
    : null;
}

export interface QaTcEmptyUploadProps {
  editable: boolean;
  pending: boolean;
  error: string | null;
  onCreate: () => void;
  create: () => Promise<unknown>;
  onImport: (pending: QaTcXlsxPending) => void;
}

/** TC가 없는 빈 상태, TC 생성과 xlsx 업로드 */
export function QaTcEmptyUpload(props: QaTcEmptyUploadProps) {
  const upload = async (sheets: QaTcSheet[]) => {
    try {
      await props.create();
    } catch (error) {
      return errorMessage(error, 'TC를 만들지 못했습니다.');
    }
    props.onImport({ sheets, fromEmpty: true });
    return null;
  };
  return (
    <div className="flex justify-center py-10">
      <section className="flex w-90 flex-col items-center gap-2 rounded-card border border-dashed border-border bg-surface px-6 py-8 text-center">
        <h2 className="text-body font-bold text-text">아직 TC가 없습니다</h2>
        <p className="text-body-sm text-text-secondary">
          빈 표를 만들어 테스트 케이스를 작성하세요
        </p>
        {props.editable && (
          <div className="mt-2 flex items-center gap-2">
            <Button
              size="sm"
              leadingIcon={<Plus aria-hidden />}
              disabled={props.pending}
              onClick={props.onCreate}
            >
              TC 생성
            </Button>
            <QaTcXlsxImport
              variant="secondary"
              limitProblem={emptyLimitProblem}
              pending={props.pending}
              onApply={upload}
            />
          </div>
        )}
        {props.error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {props.error}
          </p>
        )}
      </section>
    </div>
  );
}
