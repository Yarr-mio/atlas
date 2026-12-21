import {
  DEV_BRANCH_NAME_MAX,
  DevBranchName,
  type ProjectRepository,
  showsRepositorySplit,
} from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { useCreateDevBranch } from '@/features/dev-docs/hooks/use-dev-docs';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input, Select } from '@/ui';

const FORM_ID = 'create-dev-branch';
const CREATE_FAILED = '브랜치 폴더를 만들지 못했습니다.';

export interface CreateBranchDialogProps {
  ws: string;
  projectKey: string;
  repositories: readonly ProjectRepository[];
  open: boolean;
  onClose: () => void;
}

/** 레포 줄: 2개 이상이면 고르기(필수), 1개면 그 레포로 정해짐, 0개면 없음(D-7) */
function RepositoryField({
  repositories,
  value,
  onChange,
}: {
  repositories: readonly ProjectRepository[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [only] = repositories;
  if (showsRepositorySplit(repositories.length)) {
    return (
      <Select
        label="레포"
        value={value}
        options={repositories.map(({ id, alias, fullName }) => ({
          value: id,
          label: `${alias} · ${fullName}`,
        }))}
        onChange={onChange}
      />
    );
  }
  if (only) {
    return (
      <p className="text-body-sm text-text-secondary">
        레포 {only.alias} · {only.fullName}
      </p>
    );
  }
  return null;
}

interface BranchFormProps {
  repositories: readonly ProjectRepository[];
  repositoryId: string;
  name: string;
  message: string | undefined;
  onPick: (repositoryId: string) => void;
  onName: (name: string) => void;
  onSubmit: () => void;
}

function BranchForm({
  repositories,
  repositoryId,
  name,
  message,
  onPick,
  onName,
  onSubmit,
}: BranchFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-3">
      <RepositoryField
        repositories={repositories}
        value={repositoryId}
        onChange={onPick}
      />
      <Input
        label="브랜치 이름"
        placeholder="feat/21-chat-api"
        value={name}
        maxLength={DEV_BRANCH_NAME_MAX}
        onChange={(event) => onName(event.currentTarget.value)}
      />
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

/** D11 새 브랜치 폴더. 만든 사람이 기본 담당이다 */
export function CreateBranchDialog({
  ws,
  projectKey,
  repositories,
  open,
  onClose,
}: CreateBranchDialogProps) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState('');
  const [message, setMessage] = useState<string>();
  const create = useCreateDevBranch(ws, projectKey);
  const parsed = DevBranchName.safeParse(name);
  const repositoryId = repositories.some(({ id }) => id === picked)
    ? picked
    : (repositories[0]?.id ?? '');
  const close = () => {
    setName('');
    setMessage(undefined);
    onClose();
  };
  const submit = () => {
    if (!parsed.success || create.isPending) {
      return;
    }
    setMessage(undefined);
    const repository = showsRepositorySplit(repositories.length)
      ? { repositoryId }
      : {};
    create.mutate(
      { name: parsed.data, ...repository },
      {
        onSuccess: close,
        onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
      },
    );
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="새 브랜치 폴더"
      footer={
        <CreateFooter
          onCancel={close}
          disabled={!parsed.success || create.isPending}
        />
      }
    >
      <BranchForm
        repositories={repositories}
        repositoryId={repositoryId}
        name={name}
        message={message}
        onPick={setPicked}
        onName={setName}
        onSubmit={submit}
      />
    </Dialog>
  );
}
