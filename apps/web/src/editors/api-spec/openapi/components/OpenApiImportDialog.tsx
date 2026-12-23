import {
  ImportChanges,
  ImportCounts,
} from '@/editors/api-spec/openapi/components/ImportChanges';
import { ImportDeletes } from '@/editors/api-spec/openapi/components/ImportDeletes';
import { ImportNotes } from '@/editors/api-spec/openapi/components/ImportNotes';
import { useImportPlan } from '@/editors/api-spec/openapi/hooks/use-import-plan';
import type { PickedOpenApi } from '@/editors/api-spec/openapi/lib/openapi-file';
import { Button, Dialog } from '@/ui';

export interface OpenApiImportDialogProps {
  picked: PickedOpenApi;
  onClose: () => void;
}

const FAILED = '가져오지 못했습니다. 문서는 바뀌지 않았습니다.';

/** 가져오기 미리보기(CM-9): 추가 · 변경 · 삭제와 담지 못하는 것을 보고 반영한다. 팀원이 고치면 목록도 따라 바뀐다 */
export function OpenApiImportDialog({
  picked: { fileName, draft, notes },
  onClose,
}: OpenApiImportDialogProps) {
  const { plan, isEmpty, failed, apply } = useImportPlan(draft);
  const submit = () => {
    if (apply()) {
      onClose();
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      size="medium"
      title="OpenAPI 가져오기"
      description={`${fileName} · 이름이 같은 항목은 이어서 고치고, 파일에 없는 항목은 지웁니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={isEmpty} onClick={submit}>
            반영
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ImportCounts plan={plan} />
        {isEmpty ? (
          <p className="text-body-sm text-text-secondary">
            지금 명세와 같아 바뀌는 것이 없습니다.
          </p>
        ) : (
          <div className="flex max-h-80 flex-col gap-4 overflow-y-auto rounded-control border border-border p-3">
            <ImportDeletes plan={plan} />
            <ImportChanges plan={plan} />
          </div>
        )}
        <p className="text-body-sm text-text-secondary">
          이 창을 연 뒤에 팀원이 만든 항목은 지우지 않습니다. 반영한 뒤 ⌘Z 한
          번으로 되돌릴 수 있습니다.
        </p>
        <ImportNotes notes={notes} />
        {failed && (
          <p role="alert" className="text-body-sm text-text-danger">
            {FAILED}
          </p>
        )}
      </div>
    </Dialog>
  );
}
