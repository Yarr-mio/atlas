import type { IssueStatus } from '@polaris/schema';
import { NewIssueFields } from '@/features/issues/components/NewIssueFields';
import type { CreatedIssue } from '@/features/issues/hooks/use-issues';
import {
  type NewIssueFormState,
  useNewIssueForm,
} from '@/features/issues/hooks/use-new-issue-form';
import type { IssuesParams } from '@/features/issues/lib/links';
import { EMPTY_ISSUE_FORM } from '@/features/issues/lib/new-issue-form';
import { useKeepDialogOnPopoverEsc } from '@/features/qa';
import { Button, Dialog } from '@/ui';

const FORM_ID = 'new-issue';
const TITLE = '새 이슈';
const NAME_SEPARATOR = ', ';

export interface NewIssueDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  onClose: () => void;
  /** 만든 이슈 키(`ATLAS-21`). 그 이슈로 간다 */
  onCreated: (issueKey: string) => void;
  /** 하위 이슈 만들기(E04): 처음부터 고른 상위 이슈 번호 */
  parentNumber?: number;
  /** 보드 열의 ＋(E01): 처음부터 고른 상태 */
  status?: IssueStatus;
}

/** 이슈는 만들어졌는데 잇지 못한 것이 있다: 알리고 만든 이슈로 보낸다(닫아도 간다) */
function LinkFailedDialog({
  created: { issue, failedLinks },
  onGo,
}: {
  created: CreatedIssue;
  onGo: (issueKey: string) => void;
}) {
  const go = () => onGo(issue.key);
  return (
    <Dialog
      open
      onClose={go}
      title={TITLE}
      size="medium"
      footer={<Button onClick={go}>만든 이슈로 가기</Button>}
    >
      <p role="alert" className="text-body text-text">
        {issue.key} 이슈는 만들었지만 잇지 못한 것이 있습니다:{' '}
        {failedLinks.join(NAME_SEPARATOR)}. 이슈의 연결 탭에서 다시 이을 수
        있습니다.
      </p>
    </Dialog>
  );
}

function NewIssueFormBody({
  target,
  state,
}: {
  target: IssuesParams;
  state: NewIssueFormState;
}) {
  return (
    <form id={FORM_ID} onSubmit={state.submit} {...state.compositionProps}>
      <NewIssueFields
        target={target}
        form={state.form}
        onChange={state.setForm}
        keepOpen={state.keepOpen}
        onKeepOpenChange={state.setKeepOpen}
      />
      {state.lastKey && (
        <p role="status" className="mt-3 text-body-sm text-text-secondary">
          {state.lastKey} 이슈를 만들었습니다.
        </p>
      )}
      {state.message && (
        <p role="alert" className="mt-3 text-body-sm text-text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** H01 새 이슈 */
export function NewIssueDialog({
  ws,
  projectKey,
  open,
  onClose,
  onCreated,
  parentNumber,
  status = EMPTY_ISSUE_FORM.status,
}: NewIssueDialogProps) {
  const state = useNewIssueForm({
    ws,
    projectKey,
    initial: {
      ...EMPTY_ISSUE_FORM,
      status,
      parentNumber: parentNumber ?? null,
    },
    onCreated,
    onClose,
  });
  useKeepDialogOnPopoverEsc(open && !state.hidden);
  if (state.partial) {
    return <LinkFailedDialog created={state.partial} onGo={onCreated} />;
  }
  return (
    <Dialog
      open={open && !state.hidden}
      onClose={state.close}
      title={TITLE}
      size="medium"
      footer={
        <>
          <Button variant="secondary" onClick={state.close}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={state.blocked}>
            만들기
          </Button>
        </>
      }
    >
      <NewIssueFormBody target={{ ws, projectKey }} state={state} />
    </Dialog>
  );
}
