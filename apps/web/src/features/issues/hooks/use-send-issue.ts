import { useState } from 'react';
import { useCloseAfterSend } from '@/features/issues/hooks/use-close-after-send';
import {
  type CreatedIssue,
  type NewIssue,
  useCreateIssue,
} from '@/features/issues/hooks/use-issues';
import { errorMessage } from '@/shared/api-client';

const CREATE_FAILED = '이슈를 만들지 못했습니다.';

export interface SendIssueOptions {
  ws: string;
  projectKey: string;
  onCreated: (issueKey: string) => void;
  onClose: () => void;
}

/** 새 이슈 보내기와 그 뒤: 이슈로 가기 · 창 그대로 두기 · 실패 알리기. 보내는 동안 닫았으면 알릴 것이 없을 때만 그대로 닫힌다 */
export function useSendIssue({
  ws,
  projectKey,
  onCreated,
  onClose,
}: SendIssueOptions) {
  const [message, setMessage] = useState<string>();
  /** 이슈는 만들었는데 잇지 못한 것이 있다 */
  const [partial, setPartial] = useState<CreatedIssue>();
  const create = useCreateIssue(ws, projectKey);
  const { hidden, isHidden, show, close } = useCloseAfterSend(
    create.isPending,
    onClose,
  );

  /** onKept: 계속 만들기면 이슈로 가는 대신 부른다 */
  const send = (issue: NewIssue, onKept?: (issueKey: string) => void) => {
    setMessage(undefined);
    create.mutate(issue, {
      onSuccess: (result) => {
        if (result.failedLinks.length > 0) {
          setPartial(result);
          return;
        }
        if (isHidden()) {
          onClose();
          return;
        }
        (onKept ?? onCreated)(result.issue.key);
      },
      onError: (cause) => {
        show();
        setMessage(errorMessage(cause, CREATE_FAILED));
      },
    });
  };
  return { send, sending: create.isPending, message, partial, hidden, close };
}
