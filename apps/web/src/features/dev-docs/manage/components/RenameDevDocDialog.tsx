import { DEV_DOC_TITLE_MAX } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import {
  type DevDocTarget,
  RenameOutcome,
  useRenameDevDoc,
} from '@/features/dev-docs/manage/hooks/use-rename-dev-doc';
import { Button, Dialog, Input } from '@/ui';

const LINKS_FAILED =
  '이름은 바꿨지만 링크 일부를 고치지 못했습니다. 지금 다시 시도하거나, 나중에 같은 이름으로 다시 바꾸면 남은 링크를 고칩니다.';
const FORM_ID = 'rename-dev-doc';

/** 바꾸기 · 취소, 링크를 다 고치지 못했으면 다시 시도 · 닫기 */
function RenameFooter({
  linksFailed,
  busy,
  canSubmit,
  onClose,
  onRetry,
}: {
  linksFailed: boolean;
  busy: boolean;
  canSubmit: boolean;
  onClose: () => void;
  onRetry: () => void;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        {linksFailed ? '닫기' : '취소'}
      </Button>
      {linksFailed ? (
        <Button disabled={busy} onClick={onRetry}>
          다시 시도
        </Button>
      ) : (
        <Button type="submit" form={FORM_ID} disabled={busy || !canSubmit}>
          바꾸기
        </Button>
      )}
    </>
  );
}

export interface RenameDevDocDialogProps extends DevDocTarget {
  open: boolean;
  /** 지금 이름(입력 처음 값) */
  title: string;
  onClose: () => void;
}

/**
 * 이름 바꾸기 창(W11 결정 4 · D-5): 새 이름을 받아 바꾼다. 다른 문서의 링크를 다 고치지 못하면
 * 창을 닫지 않고 안내와 `다시 시도`(같은 이름으로 다시 요청)를 준다(결정 3). 창을 닫아도
 * 나중에 같은 이름으로 다시 바꾸면 고쳐진다(지금 이름 그대로도 `바꾸기`를 누를 수 있다)
 */
export function RenameDevDocDialog({
  open,
  title,
  onClose,
  ...target
}: RenameDevDocDialogProps) {
  const { rename, busy, message } = useRenameDevDoc(target);
  const [draft, setDraft] = useState(title);
  const [linksFailed, setLinksFailed] = useState(false);
  const name = draft.trim();

  const submit = async (next: string) => {
    const outcome = await rename(next);
    setLinksFailed(outcome === RenameOutcome.LinksFailed);
    if (outcome === RenameOutcome.Done) {
      onClose();
    }
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(name);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="이름 바꾸기"
      size="small"
      footer={
        <RenameFooter
          linksFailed={linksFailed}
          busy={busy}
          canSubmit={name !== ''}
          onClose={onClose}
          onRetry={() => void submit(name)}
        />
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-2">
        <Input
          aria-label="새 이름"
          value={draft}
          maxLength={DEV_DOC_TITLE_MAX}
          disabled={linksFailed}
          onChange={(event) => setDraft(event.currentTarget.value)}
        />
        {linksFailed && (
          <p role="alert" className="text-caption text-text-danger">
            {LINKS_FAILED}
          </p>
        )}
        {message && (
          <p role="alert" className="text-caption text-text-danger">
            {message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
