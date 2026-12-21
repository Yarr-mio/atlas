import { DEV_DOC_TITLE_MAX, DevDocTitle } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { useCreateCommonDoc } from '@/features/dev-docs/common/hooks/use-create-common-doc';
import { commonFileNamePreview } from '@/features/dev-docs/common/lib/file-name';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input } from '@/ui';

const FORM_ID = 'new-common-dev-doc';
const CREATE_FAILED = '문서를 만들지 못했습니다.';

export interface NewCommonDocDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  onClose: () => void;
  /** 만든 문서 id(dev_doc id) */
  onCreated: (devDocId: string) => void;
}

interface CommonDocFormProps {
  title: string;
  message: string | undefined;
  onTitle: (title: string) => void;
  onSubmit: () => void;
}

function CommonDocForm({
  title,
  message,
  onTitle,
  onSubmit,
}: CommonDocFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-3">
      <Input
        label="제목"
        placeholder="주간 회의록"
        value={title}
        maxLength={DEV_DOC_TITLE_MAX}
        onChange={(event) => onTitle(event.currentTarget.value)}
      />
      <p aria-label="파일명" className="text-caption text-text-tertiary">
        {commonFileNamePreview(title, new Date())}
      </p>
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

function CreateFooter({
  onCancel,
  disabled,
}: {
  onCancel: () => void;
  disabled: boolean;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onCancel}>
        취소
      </Button>
      <Button type="submit" form={FORM_ID} disabled={disabled}>
        만들기
      </Button>
    </>
  );
}

/** 공통 자유 문서 만들기(D16): 제목만 받는다. 카테고리 · 템플릿 없음 */
export function NewCommonDocDialog({
  ws,
  projectKey,
  open,
  onClose,
  onCreated,
}: NewCommonDocDialogProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState<string>();
  const create = useCreateCommonDoc(ws, projectKey);
  const parsed = DevDocTitle.safeParse(title);
  const close = () => {
    setTitle('');
    setMessage(undefined);
    onClose();
  };
  const submit = () => {
    if (!parsed.success || create.isPending) {
      return;
    }
    setMessage(undefined);
    create.mutate(
      { title: parsed.data },
      {
        onSuccess: (head) => {
          close();
          onCreated(head.id);
        },
        onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
      },
    );
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="새 공통 문서"
      footer={
        <CreateFooter
          onCancel={close}
          disabled={!parsed.success || create.isPending}
        />
      }
    >
      <CommonDocForm
        title={title}
        message={message}
        onTitle={setTitle}
        onSubmit={submit}
      />
    </Dialog>
  );
}
