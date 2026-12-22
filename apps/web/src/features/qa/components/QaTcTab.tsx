import { Plus } from 'lucide-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { useCanEditQa } from '@/features/qa/hooks/use-can-edit-qa';
import {
  useCreateQaTcWorkbook,
  useQaTcWorkbook,
} from '@/features/qa/hooks/use-qa-tc-workbook';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Button } from '@/ui';

export interface QaTcTabProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  qaCaseId: string;
  collabUrl?: string;
  /** 테스트에서 읽기 전용 지정 */
  readOnly?: boolean;
}

function isMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

function QaTcEmpty({
  editable,
  pending,
  error,
  onCreate,
}: {
  editable: boolean;
  pending: boolean;
  error: string | null;
  onCreate: () => void;
}) {
  return (
    <div className="flex justify-center py-10">
      <section className="flex w-90 flex-col items-center gap-2 rounded-card border border-dashed border-border bg-surface px-6 py-8 text-center">
        <h2 className="text-body font-bold text-text">아직 TC가 없습니다</h2>
        <p className="text-body-sm text-text-secondary">
          빈 표를 만들어 테스트 케이스를 작성하세요
        </p>
        {editable && (
          <Button
            size="sm"
            className="mt-2"
            leadingIcon={<Plus aria-hidden />}
            disabled={pending}
            onClick={onCreate}
          >
            TC 생성
          </Button>
        )}
        {error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

export function QaTcTab({
  ws,
  projectKey,
  projectId,
  qaCaseId,
  collabUrl,
  readOnly,
}: QaTcTabProps) {
  const canEdit = useCanEditQa(ws);
  const editable = readOnly === undefined ? canEdit : !readOnly;
  const workbook = useQaTcWorkbook(ws, projectKey, projectId, qaCaseId);
  const create = useCreateQaTcWorkbook(ws, projectKey, projectId, qaCaseId);

  if (workbook.isPending) {
    return (
      <p className="py-10 text-center text-body-sm text-text-tertiary">
        TC를 불러오는 중
      </p>
    );
  }
  if (workbook.isError && isMissing(workbook.error)) {
    return (
      <QaTcEmpty
        editable={editable}
        pending={create.isPending}
        error={
          create.isError
            ? errorMessage(create.error, 'TC를 만들지 못했습니다.')
            : null
        }
        onCreate={() => create.mutate()}
      />
    );
  }
  if (workbook.isError) {
    return (
      <p
        role="alert"
        className="py-10 text-center text-body-sm text-text-danger"
      >
        {errorMessage(workbook.error, 'TC를 불러오지 못했습니다.')}
      </p>
    );
  }
  return (
    <QaTcEditor
      qaCaseId={qaCaseId}
      readOnly={!editable}
      collabUrl={collabUrl}
    />
  );
}
