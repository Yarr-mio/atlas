import { ImportChanges } from '@/editors/erd/exchange/components/ImportChanges';
import { ImportIssues } from '@/editors/erd/exchange/components/ImportIssues';
import {
  type SchemaImportInput,
  useSchemaImport,
} from '@/editors/erd/exchange/hooks/use-schema-import';
import { Button, Dialog } from '@/ui';

const NO_TABLES = '이 파일에서 읽은 테이블이 없습니다.';
const KEEPS_MISSING =
  '읽지 못한 곳이 있어, 파일에 보이지 않는 테이블 · 컬럼 · 관계선은 지우지 않고 그대로 둡니다.';
const KEPT_EDITS =
  '창을 연 뒤 팀원이 만들거나 고친 항목은 파일에 없어도 지우지 않습니다:';
const OVERWRITTEN_EDITS =
  '창을 연 뒤 팀원이 만들거나 고친 항목도 파일의 값으로 바꿉니다:';

/** 창을 연 뒤 팀원이 바꾼 항목이 어떻게 되는지. 없으면 그리지 않는다 */
function EditsNotice({
  text,
  names,
}: {
  text: string;
  names: readonly string[];
}) {
  return names.length === 0 ? null : (
    <p role="status" className="text-body-sm text-text-secondary">
      {text} {names.join(', ')}
    </p>
  );
}

export interface SchemaImportDialogProps extends SchemaImportInput {
  onClose: () => void;
}

/** 가져오기 미리보기(CM-9): 바뀔 항목 · 못 읽은 곳을 보고 반영한다. ⌘Z 한 번에 돌아온다 */
export function SchemaImportDialog({
  onClose,
  ...input
}: SchemaImportDialogProps) {
  const { plan, canApply, apply } = useSchemaImport(input);
  const { fileName, source, issues } = input.schema;
  const submit = () => {
    apply();
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      size="large"
      title="DBML · Prisma 가져오기"
      description={`${fileName} · 이름이 같은 테이블과 컬럼은 이어서 고칩니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={!canApply} onClick={submit}>
            반영
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {source.tables.length === 0 ? (
          <p role="alert" className="text-body-sm text-text-danger">
            {NO_TABLES}
          </p>
        ) : (
          <ImportChanges changes={plan.changes} />
        )}
        <EditsNotice text={OVERWRITTEN_EDITS} names={plan.overwritten} />
        <EditsNotice text={KEPT_EDITS} names={plan.kept} />
        <ImportIssues
          danger
          title="읽지 못한 곳"
          issues={issues.filter(({ unread }) => unread)}
        />
        {source.partial && (
          <p className="text-body-sm text-text-secondary">{KEEPS_MISSING}</p>
        )}
        <ImportIssues
          title="가져오지 않거나 이름을 바꾼 곳"
          issues={issues.filter(({ unread }) => !unread)}
        />
      </div>
    </Dialog>
  );
}
